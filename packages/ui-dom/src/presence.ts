import type { PartTree } from '@hamur/ui-core/primitive/index'
import { getPresenceFocusWarning } from '@hamur/ui-core'
import type { PresenceTransitionStatus } from '@hamur/ui-core'
import { definePrimitive, defineOptions, opt } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, ResolvedOptions, StateView } from '@hamur/ui-core/primitive/index'
import { createLogOnce } from '@hamur/ui-utils/createLogOnce'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'
import { createAnimationsFinished } from './popups/animations'
import { Frame, flushStyles } from './popups/timeout'

/** What the renderer gives the part. */
export interface PresenceRenderer {
  /** Commits the renderer's pending updates synchronously, so the end of an exit is not painted. */
  flushSync?: ((fn: () => void) => void) | undefined
  /** Whether the first render is the hydration of server markup, which does not enter. */
  hydrating?: boolean | undefined
}

const presenceOptions = /* @__PURE__ */ defineOptions({
  present: /* @__PURE__ */ opt.boolean({ required: true }),
  keepMounted: /* @__PURE__ */ opt.boolean({ default: false }),
  onPresentChangeComplete: /* @__PURE__ */ opt.callback<(present: boolean) => void>(),
  renderer: /* @__PURE__ */ opt.value<PresenceRenderer | undefined>(),
})

type Options = ResolvedOptions<typeof presenceOptions>

const presenceState = (options: Options) => ({
  mounted: Boolean(options.present),
  transitionStatus: undefined as PresenceTransitionStatus,
})

type View = StateView<ReturnType<typeof presenceState>>

interface PresenceKernel {
  readonly instance: AnyInstance
  readonly state: View
  readonly options: Options
  set(key: 'mounted' | 'transitionStatus', value: unknown): void
}

interface PresencePart {
  watchProps?(fn: () => void): () => void
}

// Core's warning text carries the `Base UI:` prefix already.
const warnOnce = createLogOnce('warn')

/**
 * The enter and exit of the part (decision 86, rows 8 to 16). The state is the kernel's; the
 * changes of `present` are written as the renderer passes them, the element's own work (`inert`,
 * the focus warning, the waits) runs after the renderer has committed them (`watchProps`).
 */
function createPresenceRuntime(kernel: PresenceKernel) {
  const { instance } = kernel
  const frame = new Frame()
  let element: HTMLElement | null = null
  let abort: AbortController | undefined
  let job: 'enter' | 'settle' | 'exit' | undefined
  let completes = false
  let wroteInert = false
  let warned = false
  const enterWait = createAnimationsFinished({
    getElement: () => element,
    waitForStartingStyleRemoved: true,
  })
  const exitWait = createAnimationsFinished({ getElement: () => element })

  const stop = () => {
    frame.cancel()
    abort?.abort()
    abort = undefined
    enterWait.cancel()
    exitWait.cancel()
  }
  const complete = (present: boolean) => {
    if (completes) {
      completes = false
      kernel.options.onPresentChangeComplete?.(present)
    }
  }
  const signal = () => (abort = new AbortController()).signal
  // The frame after the commit, then the element's animations (row 11).
  const settle = () => frame.request(() => enterWait.run(() => complete(true), signal()))

  const change = (present: boolean) => {
    stop()
    completes = true
    instance.batch(() => {
      if (!present) {
        kernel.set('transitionStatus', 'ending')
        job = 'exit'
      } else if (kernel.state.transitionStatus === 'ending') {
        kernel.set('transitionStatus', undefined)
        job = 'settle'
      } else {
        kernel.set('mounted', true)
        kernel.set('transitionStatus', 'starting')
        job = 'enter'
      }
    })
  }

  const end = () => {
    const write = () =>
      instance.batch(() => {
        kernel.set('mounted', false)
        kernel.set('transitionStatus', undefined)
      })
    const flushSync = kernel.options.renderer?.flushSync
    if (flushSync) flushSync(write)
    else write()
    complete(false)
  }

  const commit = () => {
    const el = element
    if (!el) return
    const exiting = kernel.state.transitionStatus === 'ending'
    const next = job
    job = undefined
    if (next === 'exit' && process.env.NODE_ENV !== 'production' && !warned) {
      if (contains(el, activeElement(ownerDocument(el)))) {
        warned = true
        warnOnce(getPresenceFocusWarning())
      }
    }
    if (exiting && !wroteInert && !el.hasAttribute('inert')) {
      el.setAttribute('inert', '')
      wroteInert = true
    } else if (!exiting && wroteInert) {
      el.removeAttribute('inert')
      wroteInert = false
    }
    if (next === 'enter') {
      frame.request(() => {
        if (element) flushStyles(element)
        kernel.set('transitionStatus', undefined)
        if (completes) settle()
      })
    } else if (next === 'settle') {
      settle()
    } else if (next === 'exit') {
      frame.request(() => exitWait.run(end, signal()))
    }
  }

  // A part made with `present` true enters on the client, unless its markup was hydrated (row 9);
  // one woken by `present` turning true enters as a change.
  if (kernel.options.present) {
    if (!kernel.state.mounted) {
      change(true)
    } else if (!kernel.options.renderer?.hydrating && kernel.state.transitionStatus === undefined) {
      kernel.set('transitionStatus', 'starting')
      job = 'enter'
    }
  }
  let last = Boolean(kernel.options.present)
  const stopWatch = instance.watch((tracker) => {
    const present = Boolean(instance.view(tracker).options.present)
    if (present !== last) {
      last = present
      change(present)
    }
  })

  return {
    /** The element of the part; returns the detach. */
    attach(el: HTMLElement, part: PresencePart) {
      element = el
      const stopProps = part.watchProps?.(commit)
      commit()
      return () => {
        stopProps?.()
        if (element === el) {
          element = null
          wroteInert = false
        }
      }
    },
    destroy() {
      stopWatch()
      stop()
    },
  }
}

type PresenceRuntime = ReturnType<typeof createPresenceRuntime>

// An instance destroyed and kept again in the same task (React's StrictMode, `<Activity>`) gets
// its runtime back, with the waits it started meanwhile.
const retiring = new WeakMap<AnyInstance, PresenceRuntime>()
function retire(instance: AnyInstance, runtime: PresenceRuntime) {
  retiring.set(instance, runtime)
  queueMicrotask(() => {
    if (retiring.get(instance) === runtime && instance.destroyed) {
      retiring.delete(instance)
      runtime.destroy()
    }
  })
}

const on = (flag: boolean) => (flag ? '' : undefined)

/**
 * Presence as a primitive (decision 86): one slot that renders the app's element while `present`
 * is true, enters it with `data-starting-style` and keeps it through its exit animation. The slot
 * is a capability's, so the renderers bind it without the kernel's own enter and exit styles: the
 * runtime writes them as state.
 */
export const presencePrimitive = /* @__PURE__ */ definePrimitive({
  name: 'presence',
  options: presenceOptions,
  uses: [{ name: 'presence', capability: { name: 'presence', slots: ['presence'] } }],
  state: presenceState,
  asleep: (options) => !options.present && !options.keepMounted,
  api: (context) => {
    const retired = retiring.get(context.instance)
    retiring.delete(context.instance)
    const runtime =
      retired ??
      createPresenceRuntime({
        instance: context.instance,
        get state() {
          return context.state as unknown as View
        },
        get options() {
          return context.options
        },
        set: (key, value) => context.set(key, value as never),
      })
    context.own(() => retire(context.instance, runtime))
    return runtime
  },
  slots: (slot) => ({
    presence: slot({
      attrs: {
        'data-open': (_, options) => on(options.present),
        'data-closed': (_, options) => on(!options.present),
        'data-starting-style': (state) => on(state.transitionStatus === 'starting'),
        'data-ending-style': (state) => on(state.transitionStatus === 'ending'),
        hidden: (state) => on(!state.mounted),
      },
      present: (state, options) => state.mounted || options.keepMounted,
      bind: (el, part) => (part.api as PresenceRuntime).attach(el as HTMLElement, part),
      state: (state, options) => ({
        present: options.present,
        transitionStatus: state.transitionStatus,
      }),
    }),
  }),
})

/** The element the part renders as. */
export const presenceTags = { presence: 'div' } as const

export const presenceTree: PartTree = {
  component: 'Presence',
  root: {
    part: 'Presence',
    options: true,
    bind: { present: { from: 'present', default: true } },
    children: ['Shown'],
  },
}
