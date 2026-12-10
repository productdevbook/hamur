import { afterEach, vi } from 'vitest'
import { Fragment, createApp, createSSRApp, defineComponent, h, nextTick, reactive } from 'vue'
import type { App, VNode } from 'vue'
import { renderToString as renderVueToString } from 'vue/server-renderer'
import type { SSRContext } from 'vue/server-renderer'
import { configure, fireEvent as domFireEvent, waitFor as domWaitFor } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import '@testing-library/jest-dom/vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'

export { screen } from '@testing-library/dom'

/** `@testing-library/react` drains a macrotask after each `waitFor`, which upstream tests rely on. */
export const waitFor: typeof domWaitFor = async (callback, options) => {
  const result = await domWaitFor(callback, options)
  if (!vi.isFakeTimers()) {
    await new Promise((resolve) => {
      setTimeout(resolve, 0)
    })
  }
  return result
}
export const isJSDOM = /jsdom/.test(window.navigator.userAgent)

// The shared setup (test/setupVitest.ts) disables exit animations for every project.
;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true

// Mirrors test/setupVitest.ts, which swaps jsdom's 16ms animation frames for a macrotask so that
// `await user.click()` (which yields a macrotask between steps) sees frame-deferred opens.
if (isJSDOM) {
  globalThis.requestAnimationFrame = (callback) => {
    setTimeout(() => callback(0), 0)
    return 0
  }
}

/** Switches that tests flip for themselves; reset after every test. */
export const harness = { skipFrameWait: false, skipMacrotaskWait: false }

const mounted: Array<() => void> = []

afterEach(() => {
  harness.skipFrameWait = false
  harness.skipMacrotaskWait = false
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
  vi.resetAllMocks()
  // `warn` and `error` share one log-once store; mirrors test/setupVitest.ts.
  resetLogOnce()
  // Unmount every tree even when one throws, so a broken tree does not leak into the next test.
  let error: unknown
  while (mounted.length) {
    try {
      mounted.pop()!()
    } catch (err) {
      error ??= err
    }
  }
  if (error) {
    throw error
  }
})

/** Resolves once Vue has flushed pending updates (the analogue of React's `act`). */
export async function flush() {
  await nextTick()
  await nextTick()
}

// `@testing-library/react` runs every user-event call inside `act`, which flushes React before the
// call resolves. This is the Vue analogue, so `await user.click()` leaves the DOM updated.
configure({
  asyncWrapper: async (callback) => {
    const result = await callback()
    await flush()
    // Like @testing-library/react, drain a macrotask so work queued by the call has run (a frame
    // is a macrotask here, see above).
    if (!vi.isFakeTimers() && !harness.skipMacrotaskWait) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
      // React's `act` renders for longer than a real frame, so a press that opens a popup on the
      // next frame (a mouse press on a menu trigger) has opened by the time the call resolves.
      // Vue renders in microtasks, finishing in a few milliseconds, well before the frame.
      // A test of animation timing can opt out (`harness.skipFrameWait`): `user.click` already takes 25 to
      // 30ms in Firefox, and the frame costs up to 16ms more of the 50ms the test has.
      if (!isJSDOM && !harness.skipFrameWait) {
        // A test that replaces `requestAnimationFrame` never sees it fire, so give up after a while.
        await new Promise((resolve) => {
          requestAnimationFrame(resolve)
          setTimeout(resolve, 40)
        })
      }
    }
    return result
  },
})

export async function act(callback: () => unknown) {
  await callback()
  await flush()
}

type EventFn = (element: Element | Window | Document, options?: object) => Promise<boolean>

function wrapFire(name: 'click' | 'focus' | 'blur'): EventFn {
  return async (element, options) => {
    const result = domFireEvent[name](element as Element, options)
    // @testing-library/react also fires the bubbling variant, which React listens to.
    if (name === 'focus') {
      domFireEvent.focusIn(element as Element, options)
    } else if (name === 'blur') {
      domFireEvent.focusOut(element as Element, options)
    }
    await flush()
    return result
  }
}

/** `fireEvent` from @testing-library/dom followed by a Vue flush. */
export const fireEvent = Object.assign(
  async (element: Element | Window | Document, event: Event) => {
    const result = domFireEvent(element as Element, event)
    await flush()
    return result
  },
  { click: wrapFire('click'), focus: wrapFire('focus'), blur: wrapFire('blur') },
)

export function createFormDataSpy(name: string) {
  return vi.fn((event: SubmitEvent) => {
    event.preventDefault()
    return new FormData(event.currentTarget as HTMLFormElement).get(name)
  })
}

export function randomStringValue() {
  return `r${Math.random().toString(36).slice(2)}`
}

export interface RenderResult<P extends object> {
  container: HTMLElement
  user: ReturnType<typeof userEvent.setup>
  setProps(next: Partial<P>): Promise<void>
  unmount(): void
}

type Factory<P> = (props: P) => VNode | VNode[]

/** The root component of a test tree; the factory runs inside its render function. */
function createRoot<P extends object>(factory: Factory<P>, props: P) {
  return defineComponent({
    setup: () => () => {
      const result = factory(props)
      return Array.isArray(result) ? h(Fragment, result) : result
    },
  })
}

// Vue's `isSpecialBooleanAttr`: attributes present or absent, written with their markup name.
const SPECIAL_BOOLEAN_ATTRIBUTES = new Set([
  'itemscope',
  'allowfullscreen',
  'formnovalidate',
  'ismap',
  'nomodule',
  'novalidate',
  'readonly',
])
// Attributes whose `false` is a value.
const ENUMERATED_ATTRIBUTES = new Set(['spellcheck', 'draggable', 'translate', 'contenteditable'])
// Set as DOM properties, which a server render writes as attributes the DOM need not reflect.
const DOM_PROPERTIES = new Set([
  'value',
  'checked',
  'selected',
  'muted',
  'indeterminate',
  'innerHTML',
  'textContent',
])

/**
 * The attributes the hydration render gives an element that the server markup does not have.
 * Vue's own check compares text, class, style and the known HTML attributes only, and leaves the
 * server's value of any other attribute (`aria-*`, `data-*`) in place: a mismatch there would
 * stay in the DOM unnoticed. Read it right after `mount`, before the updates the mount queued.
 */
function findAttributeMismatches(app: App) {
  const mismatches: string[] = []
  const visit = (vnode: VNode | null | undefined) => {
    if (!vnode) {
      return
    }
    if (vnode.component) {
      visit(vnode.component.subTree)
      return
    }
    const el = vnode.el as Element | null
    const allowed = el instanceof Element ? el.getAttribute('data-allow-mismatch') : null
    const attributesAllowed = allowed === '' || allowed?.split(',').includes('attribute')
    if (typeof vnode.type === 'string' && el instanceof Element && !attributesAllowed) {
      for (const [rawKey, value] of Object.entries(vnode.props ?? {})) {
        // `^name` is set as an attribute, `.name` as a property.
        const key = rawKey.startsWith('^') ? rawKey.slice(1) : rawKey
        if (
          key.startsWith('.') ||
          key === 'class' ||
          key === 'style' ||
          key === 'key' ||
          key.startsWith('ref') ||
          /^on[A-Z]/.test(key) ||
          DOM_PROPERTIES.has(key)
        ) {
          continue
        }
        // Vue writes a boolean attribute (and a boolean property it sets) as present or absent,
        // and any other attribute as the string of its value (`aria-expanded="false"`).
        const presence =
          typeof value === 'boolean' &&
          !ENUMERATED_ATTRIBUTES.has(key) &&
          !/^(aria|data)-/.test(key) &&
          (SPECIAL_BOOLEAN_ATTRIBUTES.has(key.toLowerCase()) ||
            typeof (el as any)[key] === 'boolean')
        const actual = presence ? el.hasAttribute(key) : el.getAttribute(key)
        const expected = presence ? value === true : value == null ? null : String(value)
        if (actual !== expected) {
          mismatches.push(
            `Attribute mismatch on <${vnode.type}> ${key}: server ${JSON.stringify(actual)}, ` +
              `client ${JSON.stringify(expected)}`,
          )
        }
      }
    }
    if (Array.isArray(vnode.children)) {
      for (const child of vnode.children) {
        visit(child as VNode)
      }
    }
  }
  // eslint-disable-next-line no-underscore-dangle -- the mounted root instance; `App` exposes no other way to it.
  visit(app._instance?.subTree)
  return mismatches
}

/** A Vue hydration mismatch warning (`Hydration node mismatch`, `Hydration attribute mismatch`, ...). */
const isHydrationMismatch = (message: string) => /^Hydration .*mismatch/i.test(message)

async function mountApp<P extends object>(
  app: App,
  container: HTMLElement,
  props: P,
  ownContainer: boolean,
  afterMount?: () => void,
): Promise<RenderResult<P>> {
  const bodyBefore = new Set(document.body.children)
  let error: unknown
  let failed = false
  app.config.errorHandler = (err) => {
    if (!failed) {
      failed = true
      error = err
    }
  }
  let unmounted = false
  const unmount = () => {
    if (!unmounted) {
      unmounted = true
      try {
        app.unmount()
      } catch (err) {
        // A component whose render threw has no subtree, and unmounting it throws; the error
        // that broke the render was already reported. Remove what the tree put in the body
        // (portals), which the failed unmount left behind.
        if (!failed) {
          throw err
        }
        for (const child of Array.from(document.body.children)) {
          if (!bodyBefore.has(child) && child !== container) {
            child.remove()
          }
        }
      } finally {
        if (ownContainer) {
          container.remove()
        }
      }
    }
  }
  mounted.push(unmount)
  app.mount(container)
  afterMount?.()
  await flush()
  // Vue ignores a listener for an event timestamped in the same millisecond it was attached, which
  // only synthetic events fired straight after mounting can hit. Under fake timers the wait would
  // never end.
  if (!vi.isFakeTimers()) {
    await new Promise((resolve) => setTimeout(resolve, 2))
  }
  if (failed) {
    throw error
  }
  return {
    container,
    user: userEvent.setup(),
    async setProps(next) {
      Object.assign(props, next)
      await flush()
    },
    unmount,
  }
}

/**
 * Mounts the vnode returned by `factory`. The factory runs inside a render function because
 * Vue refs need a render owner. Rejects when mounting throws, like React's `render` does.
 */
export async function render<P extends object = Record<string, never>>(
  factory: Factory<P>,
  initialProps: P = {} as P,
  options: { container?: HTMLElement } = {},
): Promise<RenderResult<P>> {
  // As `@testing-library/react`, a given container is used as it is and left in place.
  const container = options.container ?? document.body.appendChild(document.createElement('div'))
  const props = reactive({ ...initialProps }) as P
  return mountApp(createApp(createRoot(factory, props)), container, props, !options.container)
}

export interface ServerRenderResult<P extends object> {
  container: HTMLElement
  /** The markup `vue/server-renderer` produced, as it was put in the container. */
  html: string
  /**
   * Hydrates the server markup with `createSSRApp` and flushes the updates it queues. Rejects on
   * a hydration mismatch (Vue only warns), naming each one.
   */
  hydrate(): Promise<RenderResult<P>>
}

/**
 * Upstream's `renderToString` of `createRenderer`: renders the tree with `vue/server-renderer`,
 * puts the markup in the container (in the document, as upstream's server container is) and
 * returns `hydrate`, which takes it over with `createSSRApp`. Teleported content goes to its
 * target, as a server page would place it.
 */
export async function renderToString<P extends object = Record<string, never>>(
  factory: Factory<P>,
  initialProps: P = {} as P,
  options: { container?: HTMLElement } = {},
): Promise<ServerRenderResult<P>> {
  const container = options.container ?? document.body.appendChild(document.createElement('div'))
  if (!options.container) {
    // Removed after the test even when it never hydrates.
    mounted.push(() => container.remove())
  }
  const props = reactive({ ...initialProps }) as P
  const context: SSRContext = {}
  const html = await renderVueToString(createSSRApp(createRoot(factory, props)), context)
  container.innerHTML = html
  for (const [target, content] of Object.entries(context.teleports ?? {})) {
    document.querySelector(target)?.insertAdjacentHTML('beforeend', content)
  }
  return {
    container,
    html,
    async hydrate() {
      const app = createSSRApp(createRoot(factory, props))
      const mismatches: string[] = []
      app.config.warnHandler = (message, _instance, trace) => {
        if (isHydrationMismatch(message)) {
          mismatches.push(message)
        } else {
          console.warn(`[Vue warn]: ${message}${trace ? `\n${trace}` : ''}`)
        }
      }
      const result = await mountApp(app, container, props, !options.container, () => {
        // Before the updates the mount queued: the DOM still holds the server's attributes.
        mismatches.push(...findAttributeMismatches(app))
      })
      if (mismatches.length > 0) {
        throw new Error(`Base UI test: hydration mismatch.\n${mismatches.join('\n')}`)
      }
      return result
    },
  }
}
