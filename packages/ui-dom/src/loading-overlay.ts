import {
  LIVE_ANNOUNCER_CLEAR_DELAY,
  LIVE_ANNOUNCER_MOUNT_DELAY,
  LOADING_OVERLAY_DEFAULTS,
  REASONS,
  createGenericEventDetails,
  createLoadingOverlayTiming,
  getLoadingOverlayLabels,
  getLoadingOverlayWait,
  getLoadingOverlayWarnings,
  isLoadingOverlayBlocked,
  reduceLoadingOverlayTiming,
} from '@hamur/ui-core'
import type {
  LoadingOverlayBlockedChangeEventDetails,
  LoadingOverlayLabels,
  LoadingOverlayOverlayState,
  LoadingOverlayState,
  LoadingOverlayTimingInput,
  PresenceTransitionStatus,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, PartTree, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { warn } from '@hamur/ui-utils/warn'
import { LiveStatus } from './live-status'
import { createAnimationsFinished } from './popups/animations'
import { resolveFocusOption } from './popups/focusScope'
import type { FocusOption } from './popups/focusScope'
import { Frame, Timeout, flushStyles } from './popups/timeout'
import { focusWithTabIndex } from './temporary-focus'

const loadingOverlayOptions = /* @__PURE__ */ defineOptions({
  loading: /* @__PURE__ */ opt.boolean({
    default: LOADING_OVERLAY_DEFAULTS.loading,
    doc: 'Whether the region is busy. The component never changes it.',
  }),
  delay: /* @__PURE__ */ opt.number({
    default: LOADING_OVERLAY_DEFAULTS.delay,
    doc: 'The milliseconds before the overlay shows and the region is blocked. A shorter load shows\nnothing; `0` blocks at once.',
  }),
  minDuration: /* @__PURE__ */ opt.number({
    default: LOADING_OVERLAY_DEFAULTS.minDuration,
    doc: 'The milliseconds the overlay stays once shown.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<LoadingOverlayLabels>>({
    doc: 'The announced texts, in English by default. An empty text announces nothing.',
  }),
  finalFocus: /* @__PURE__ */ opt.value<FocusOption>({
    doc: 'Determines the element to focus when the region is given back, when focus was in it or is in\nthe Overlay: the element that was focused by default, `false` to leave focus on the Root.',
  }),
  onBlockedChange: /* @__PURE__ */ opt.callback<
    (blocked: boolean, eventDetails: LoadingOverlayBlockedChangeEventDetails) => void
  >({
    doc: 'Event handler called when the region is blocked and when it is given back. On `false` its\ncontrols can be focused already.',
  }),
  hydrating: /* @__PURE__ */ opt.boolean({
    default: false,
    internal: true,
    doc: "Whether the first render is the server's or its hydration, which shows the overlay at once.",
  }),
})

export type LoadingOverlayOptions = ResolvedOptions<typeof loadingOverlayOptions>

export interface LoadingOverlayView {
  /** Whether the region is blocked. */
  readonly visible: boolean
  /** Whether the overlay is on the screen: until its exit ends. */
  readonly mounted: boolean
  readonly transitionStatus: PresenceTransitionStatus
}

export interface LoadingOverlayApi {
  /** The Root's element (its `bind`): the clock runs while it is attached. */
  attachRoot(element: HTMLElement, watchProps?: (fn: () => void) => () => void): () => void
  /** The Content's element: `inert` while blocked. */
  attachContent(element: HTMLElement): () => void
  attachOverlay(element: HTMLElement): () => void
  attachStatus(element: HTMLElement): () => void
}

/** The focus a blocked region took, and the decision where it goes back to. */
interface Hold {
  /** The element that had it and all that was around it. */
  path: (Node | null)[]
  /** The hold of a region given back inside, which this decision passes the focus on to. */
  next?: Hold | null
  give(): boolean | undefined
}

interface Region {
  hold?: Hold | null
  isBlocked(): boolean
  /** Decides where `hold` goes; while the region or one around it is blocked, that one keeps it. */
  settle(hold?: Hold | null): boolean
}

const regionsByRoot = new WeakMap<Node, Region>()
const regionsByContent = new WeakMap<Node, Region>()

function pathOf(element: Element) {
  const path: Node[] = []
  for (let node: Node | null | undefined = element; node;) {
    path.push(node)
    node = (node as Element).assignedSlot || node.parentNode || (node as ShadowRoot).host
  }
  return path
}

/** The blocked regions whose Root or Content is around `element`, the innermost first. */
const blockedAround = (element: Element, regions: WeakMap<Node, Region>) =>
  pathOf(element).flatMap((node) => {
    const region = regions.get(node)
    return region?.isBlocked() ? region : []
  })

/** Holds the focus of `element`: without the element it goes to the region it was in. */
function holdFocus(element: HTMLElement): Hold {
  const [inside] = blockedAround(element, regionsByRoot)
  return {
    path: pathOf(element),
    give: () => giveFocus(element) || (inside?.isBlocked() && inside.settle()),
  }
}

const getFocused = (node: Element | null) => activeElement(ownerDocument(node))

const isFocusLost = (active: Element | null) => !active || active === active.ownerDocument.body

/** Focuses `element`. One inside a blocked region is left to the outermost such region. */
function giveFocus(element: HTMLElement): boolean {
  const around = blockedAround(element, regionsByContent).pop()
  if (around) return around.settle(holdFocus(element))
  element.focus({ preventScroll: true })
  return contains(element, getFocused(element))
}

function createLoadingOverlayRuntime(context: {
  instance: AnyInstance
  state: object
  options: object
  set(key: string, value: unknown): void
}): LoadingOverlayApi & { stop(): void } {
  const { instance } = context
  const state = context.state as LoadingOverlayView
  const options = context.options as LoadingOverlayOptions
  let root: HTMLElement | null = null
  let content: HTMLElement | null = null
  let overlay: HTMLElement | null = null
  let statusSince: number | null = null
  let timing = createLoadingOverlayTiming(state.visible)
  let announced = false
  const status = new LiveStatus()
  const clock = new Timeout()
  const speech = new Timeout()
  const checks = new Timeout()
  const frame = new Frame()
  const exit = createAnimationsFinished({ getElement: () => overlay })
  let abort: AbortController | undefined

  const write = (view: Partial<LoadingOverlayView>) =>
    instance.batch(() => {
      for (const [key, value] of Object.entries(view)) context.set(key, value)
    })

  const enter = () =>
    frame.request(() => {
      if (overlay) flushStyles(overlay)
      write({ transitionStatus: undefined })
    })

  const announceLoading = () => {
    if (announced || statusSince === null) return
    const text = getLoadingOverlayLabels(options.labels).loading
    // A region that was just added is not read yet.
    const wait = statusSince + LIVE_ANNOUNCER_MOUNT_DELAY - performance.now()
    const say = () => {
      announced = text !== ''
      status.announce(text)
    }
    if (wait > 0) speech.start(wait, say)
    else {
      speech.clear()
      say()
    }
  }

  const announceLoaded = () => {
    speech.clear()
    const text = getLoadingOverlayLabels(options.labels).loaded
    if (announced && text !== '') {
      status.announce(text)
      speech.start(LIVE_ANNOUNCER_CLEAR_DELAY, () => status.clear())
    } else status.clear()
    announced = false
  }

  const report = (blocked: boolean) =>
    options.onBlockedChange?.(
      blocked,
      createGenericEventDetails(REASONS.none) as LoadingOverlayBlockedChangeEventDetails,
    )

  const check = () => {
    if (process.env.NODE_ENV === 'production') return
    checks.start(0, () => {
      if (!root || !state.visible) return
      const facts = {
        content: content !== null,
        overlay: overlay !== null,
        nested: contains(content, overlay),
      }
      for (const message of getLoadingOverlayWarnings(facts)) warn(message)
    })
  }

  // Focus leaves first: a browser moves it to the body when its element becomes inert.
  const block = () => {
    if (!content) return
    const active = getFocused(content) as HTMLElement | null
    if (contains(content, active)) {
      region.hold = holdFocus(active!)
      if (root) focusWithTabIndex(root)
    }
    content.toggleAttribute('inert', true)
  }

  /** The decision of this region, for one around it to hold. */
  const handOver = (hold: Hold | null | undefined): Hold => ({
    path: pathOf(root!),
    next: hold,
    give: () => region.settle(hold),
  })

  const returnFocus = () => {
    if (!root) return
    const own = region.hold
    region.hold = null
    for (let { hold } of blockedAround(root, regionsByContent)) {
      for (; hold; hold = hold.next) {
        const { path } = hold
        if (path.includes(root)) {
          // It took the focus from here: this decision takes the place of its own.
          const last = own ?? (path.includes(content) ? { ...hold } : null)
          if (last || path.includes(overlay)) Object.assign(hold, handOver(last))
          return
        }
      }
    }
    const active = getFocused(root)
    if (contains(overlay, active) || (own && (active === root || isFocusLost(active)))) {
      region.settle(own)
    }
  }

  const show = () => {
    abort?.abort()
    exit.cancel()
    block()
    if (state.mounted) write({ visible: true, transitionStatus: undefined })
    else {
      write({ visible: true, mounted: true, transitionStatus: 'starting' })
      if (overlay) enter()
    }
    announceLoading()
    report(true)
    check()
  }

  const hide = () => {
    frame.cancel()
    content?.removeAttribute('inert')
    returnFocus()
    const leave = () => write({ mounted: false, transitionStatus: undefined })
    write({ visible: false, transitionStatus: 'ending' })
    if (overlay) exit.run(leave, (abort = new AbortController()).signal)
    else leave()
    announceLoaded()
    report(false)
  }

  // Read from the DOM's side of a render: the Content's new controls are in the page.
  const sync = () => {
    const input: LoadingOverlayTimingInput = {
      loading: options.loading,
      delay: options.delay,
      minDuration: options.minDuration,
      now: performance.now(),
      exiting: state.mounted && !state.visible,
    }
    const wasBlocked = isLoadingOverlayBlocked(timing)
    timing = reduceLoadingOverlayTiming(timing, input)
    const wait = getLoadingOverlayWait(timing, input)
    if (wait === null) clock.clear()
    else clock.start(wait, sync)
    const isBlocked = isLoadingOverlayBlocked(timing)
    if (isBlocked === wasBlocked) return
    if (isBlocked) show()
    else hide()
  }

  const stop = () => {
    for (const timer of [clock, speech, checks]) timer.clear()
    frame.cancel()
    abort?.abort()
    exit.cancel()
  }

  const region: Region = {
    isBlocked: () => isLoadingOverlayBlocked(timing),
    settle(hold = region.hold) {
      if (!root) return false
      const around = blockedAround(root, regionsByContent).pop()
      if (around?.settle(handOver(hold))) return true
      if (region.isBlocked()) {
        region.hold = hold ?? holdFocus(root)
        return focusWithTabIndex(root)
      }
      const before = getFocused(root)
      const target = resolveFocusOption(options.finalFocus ?? true, '')
      const isDone =
        target === true
          ? hold?.give()
          : target
            ? giveFocus(target)
            : getFocused(root) !== before || isFocusLost(before)
      return isDone || focusWithTabIndex(root)
    },
  }

  return {
    stop,
    attachRoot(element, watchProps) {
      root = element
      regionsByRoot.set(element, region)
      const stopProps = watchProps?.(sync)
      if (state.mounted && !state.visible) write({ mounted: false, transitionStatus: undefined })
      sync()
      if (state.visible) check()
      return () => {
        stopProps?.()
        stop()
        regionsByRoot.delete(element)
        if (root === element) root = null
      }
    },
    attachContent(element) {
      content = element
      regionsByContent.set(element, region)
      if (state.visible) block()
      return () => {
        regionsByContent.delete(element)
        if (state.visible) element.removeAttribute('inert')
        if (content === element) content = null
      }
    },
    attachOverlay(element) {
      overlay = element
      if (state.transitionStatus === 'starting') enter()
      return () => {
        if (overlay === element) overlay = null
      }
    },
    attachStatus(element) {
      status.setStatusElement(element)
      statusSince = performance.now()
      if (state.visible) announceLoading()
      return () => {
        speech.clear()
        status.setStatusElement(null)
        statusSince = null
      }
    },
  }
}

type LoadingOverlayRuntime = ReturnType<typeof createLoadingOverlayRuntime>

// A renderer that keeps a destroyed instance (StrictMode) builds the api again: the timing stays.
const runtimes = new WeakMap<AnyInstance, LoadingOverlayRuntime>()

const on = (flag: unknown) => (flag ? '' : undefined)

const loadingState = (
  state: LoadingOverlayView,
  options: LoadingOverlayOptions,
): LoadingOverlayState => ({ loading: options.loading, visible: state.visible })

const loadingAttrs = {
  'data-loading': (_: LoadingOverlayView, options: LoadingOverlayOptions) => on(options.loading),
  'data-visible': (state: LoadingOverlayView) => on(state.visible),
}

/**
 * LoadingOverlay as a primitive: once `loading` has lasted `delay`, the Overlay is rendered and the
 * Content is `inert`, for at least `minDuration`. Focus in the Content moves to the Root before it
 * is blocked and back after it is given back; the status region, the Root's last child, says both.
 * The Content is `aria-busy` while loading, and nothing is announced from inside it. The Overlay's
 * enter and exit are the runtime's state, so a kept one plays them too.
 */
export const loadingOverlayPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'loading-overlay',
  options: loadingOverlayOptions,
  state: (options) => {
    const visible = options.loading && options.hydrating
    return { visible, mounted: visible, transitionStatus: undefined as PresenceTransitionStatus }
  },
  api: (context): LoadingOverlayApi => {
    let runtime = runtimes.get(context.instance)
    if (!runtime) {
      runtime = createLoadingOverlayRuntime(context as never)
      runtimes.set(context.instance, runtime)
    }
    context.own(runtime.stop)
    return runtime
  },
  slots: (slot) => ({
    root: slot({
      attrs: loadingAttrs,
      bind: (el, part) =>
        part.api.attachRoot(el as HTMLElement, part.watchProps && ((fn) => part.watchProps!(fn))),
      state: (state, options) => {
        // Read here, so the Root commits a change of them and the clock follows it.
        void [options.delay, options.minDuration]
        return loadingState(state, options)
      },
    }),
    content: slot({
      attrs: {
        inert: (state) => on(state.visible),
        'aria-busy': (_, options) => (options.loading ? 'true' : undefined),
        ...loadingAttrs,
      },
      bind: (el, part) => part.api.attachContent(el as HTMLElement),
      state: loadingState,
    }),
    overlay: slot({
      props: {
        keepMounted: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether to keep the element in the DOM while the overlay is not shown.',
        }),
      },
      attrs: {
        'data-open': (state) => on(state.visible),
        'data-closed': (state) => on(!state.visible),
        'data-starting-style': (state) => on(state.transitionStatus === 'starting'),
        'data-ending-style': (state) => on(state.transitionStatus === 'ending'),
        inert: (state) => on(!state.visible),
        hidden: (state) => on(!state.mounted),
      },
      present: (state, _, props) => state.mounted || props.keepMounted,
      instant: true,
      bind: (el, part) => part.api.attachOverlay(el as HTMLElement),
      state: (state, options): LoadingOverlayOverlayState => ({
        ...loadingState(state, options),
        transitionStatus: state.transitionStatus,
      }),
    }),
    status: slot({
      attrs: {
        role: 'status',
        'aria-live': 'polite',
        'aria-atomic': 'true',
        style: /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>),
      },
      bind: (el, part) => part.api.attachStatus(el as HTMLElement),
    }),
  }),
})

/** The element each part renders as; the `status` is rendered by the Root, as its last child. */
export const loadingOverlayTags = {
  root: 'div',
  content: 'div',
  overlay: 'div',
  status: 'div',
} as const

const REGION_ATTRIBUTES = {
  'data-loading': 'Present while `loading` is set.',
  'data-visible': 'Present while the overlay is shown and the region is blocked.',
}

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const loadingOverlayDocs = {
  component: 'LoadingOverlay',
  source: 'packages/ui-dom/src/loading-overlay.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'LoadingOverlayRoot',
      description:
        'Holds the region and the overlay over it, and has focus while the region it was in is blocked.\nPosition it, so the Overlay can cover it.\nRenders a `<div>` element, with the status region as its last child.',
      options: true,
      props: {
        labels: { type: 'Partial<LoadingOverlayLabels>' },
        finalFocus: { type: 'FocusOption' },
        onBlockedChange: {
          type: '((blocked: boolean, eventDetails: LoadingOverlayBlockedChangeEventDetails) => void)',
        },
      },
      attributes: REGION_ATTRIBUTES,
    },
    Content: {
      slot: 'content',
      export: 'LoadingOverlayContent',
      description:
        'The region that is blocked for every input while the overlay is shown.\nRenders a `<div>` element.',
      attributes: REGION_ATTRIBUTES,
    },
    Overlay: {
      slot: 'overlay',
      export: 'LoadingOverlayOverlay',
      description:
        'Covers the region, with the spinner, text or progress of your own, and buttons that keep\nworking. Rendered while the overlay is shown.\nRenders a `<div>` element.',
      attributes: {
        'data-open': 'Present while the overlay is shown.',
        'data-closed': 'Present while it is not.',
        'data-starting-style': 'Present when the overlay is animating in.',
        'data-ending-style': 'Present when the overlay is animating out.',
      },
    },
  },
}

export const loadingOverlayTree: PartTree = {
  component: 'LoadingOverlay',
  root: {
    part: 'Root',
    options: true,
    children: [
      { part: 'Content', children: ['Saved addresses'] },
      { part: 'Overlay', bind: { keepMounted: 'keepMounted' }, children: ['Saving'] },
    ],
  },
}
