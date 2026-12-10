import { afterEach, vi } from 'vitest'
import { flushSync, hydrate, mount, tick, unmount } from 'svelte'
import { configure, fireEvent as domFireEvent, waitFor as domWaitFor } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import '@testing-library/jest-dom/vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import Root from './fixtures/Root.svelte'
import { Fragment } from './fixtures/Tree.svelte'
import type { Child, SetupComponent, VNode } from './fixtures/Tree.svelte'

export { screen } from '@testing-library/dom'
export { Fragment }
export type { Child, VNode }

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
// `await user.click()` (which yields a macrotask between steps) sees frame-deferred work.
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
  while (mounted.length) {
    mounted.pop()!()
  }
})

/** Resolves once Svelte has flushed pending updates and effects (the analogue of React's `act`). */
export async function flush() {
  flushSync()
  await tick()
  await tick()
}

// `@testing-library/react` runs every user-event call inside `act`, which flushes React and then
// drains a macrotask before the call resolves. This is the Svelte analogue.
configure({
  asyncWrapper: async (callback) => {
    const result = await callback()
    await flush()
    // A test of a state that lasts a frame or two (`frameSensitiveTests`) looks right after the call.
    if (!vi.isFakeTimers() && !harness.skipMacrotaskWait) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
      // React's `act` renders for longer than a real frame, so a press that opens a popup on the
      // next frame (a mouse press on a menu trigger) has opened by the time the call resolves.
      // Svelte flushes in microtasks, finishing well before the frame.
      // A test of animation timing can opt out (`harness.skipFrameWait`): `user.click` already takes 25 to
      // 30ms in Firefox, and the frame costs up to 16ms more of the 50ms the test has.
      if (!isJSDOM && !harness.skipFrameWait) {
        await frame()
      }
    }
    return result
  },
})

/** Resolves after the next animation frame, which is when work a mount queued with `requestAnimationFrame` has run. */
async function frame() {
  // A test that replaces `requestAnimationFrame` never sees it fire, so give up after a while.
  await new Promise((resolve) => {
    requestAnimationFrame(resolve)
    setTimeout(resolve, 40)
  })
}

export async function act(callback: () => unknown) {
  await callback()
  await flush()
}

type EventFn = (element: Element | Window | Document, options?: object) => Promise<boolean>

function wrapFire(name: 'click' | 'focus' | 'blur'): EventFn {
  return async (element, options) => {
    const result = domFireEvent[name](element as Element, options)
    // @testing-library/react also fires the bubbling variant.
    if (name === 'focus') {
      domFireEvent.focusIn(element as Element, options)
    } else if (name === 'blur') {
      domFireEvent.focusOut(element as Element, options)
    }
    await flush()
    return result
  }
}

/** `fireEvent` from @testing-library/dom followed by a Svelte flush. */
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

/**
 * The analogue of `React.createElement` / JSX. `type` is a tag name, a Svelte component, a
 * `defineComponent` result or `Fragment`. `children` is a node, a list of nodes, or a function
 * returning them. Props use Svelte names (`class`, `onclick`); a `ref` function receives the
 * element (or `null` on teardown); a `render` function is turned into a `render` snippet that
 * renders the node it returns.
 */
export function h(
  type: VNode['type'],
  props?: Record<string, any> | null,
  children?: Child | (() => Child) | ((payload: any) => Child),
): VNode {
  // A function that takes an argument is a slot with a payload (`Tooltip.Root` children), which
  // the component calls itself, as Svelte does with a function-valued `children` prop.
  if (typeof children === 'function' && children.length > 0) {
    return { type, props: { ...props, children }, children: [] }
  }
  const resolved = typeof children === 'function' ? (children as () => Child)() : children
  // Like React, an explicit list keeps its `false`/`null` slots, so the siblings after a
  // conditional child keep their position (and their DOM nodes) when it appears or goes away.
  const list = Array.isArray(resolved)
    ? resolved
    : resolved === undefined || resolved === null || resolved === false
      ? []
      : [resolved]
  return { type, props: props ?? {}, children: list }
}

/**
 * Svelte has no component-returning-JSX. `setup` runs once per instance, like a Svelte component
 * script (use `$state` inside), and returns the function that produces the node to render.
 */
export function defineComponent(
  setup: (props: Record<string, any>) => () => Child,
): SetupComponent {
  return { __setup: setup }
}

export interface RenderResult<P extends object> {
  container: HTMLElement
  user: ReturnType<typeof userEvent.setup>
  setProps(next: Partial<P>): Promise<void>
  unmount(): void
}

const OPEN_ON_MOUNT = '[data-open], [data-popup-open]'

/**
 * Mounts the node returned by `factory`. The factory runs inside a template expression, so it
 * tracks the props it reads. Rejects when mounting throws, like React's `render` does.
 */
export async function render<P extends object = Record<string, never>>(
  factory: (props: P) => Child,
  initialProps: P = {} as P,
  /**
   * As `@testing-library/react`'s `render`: mount into this element instead of a new one. With
   * `hydrate`, the container holds the server markup of the same tree, which is hydrated.
   */
  options: { container?: HTMLElement; hydrate?: boolean } = {},
): Promise<RenderResult<P>> {
  const container = options.container ?? document.createElement('div')
  if (!options.container) {
    // Native `change`, focus and form events only work on connected nodes.
    document.body.append(container)
  }
  let unmounted = false
  let app: ReturnType<typeof mount> | undefined
  const unmountApp = () => {
    if (!unmounted) {
      unmounted = true
      if (app) {
        unmount(app)
      }
      // `@testing-library/react` removes only a container it appended to the body.
      if (!options.container || container.parentNode === document.body) {
        container.remove()
      }
    }
  }
  mounted.push(unmountApp)
  try {
    app = (options.hydrate ? hydrate : mount)(Root, {
      target: container,
      props: { factory, initialProps },
    })
    await flush()
    // React's `act` drains a macrotask before `render` resolves, which is when the async floating
    // position (and so the popup's visibility) has been applied.
    if (!vi.isFakeTimers()) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
      // A popup that is open on mount moves focus into itself on the next frame, which must not
      // land between the test's own focus calls and its first key press. Other tests keep the
      // layout timing they have.
      if (!isJSDOM && !harness.skipFrameWait && container.querySelector(OPEN_ON_MOUNT)) {
        await frame()
      }
    }
  } catch (error) {
    unmountApp()
    throw error
  }
  return {
    container,
    // user-event ends every call with a `setTimeout(0)`; a test of a state that lasts a frame or two
    // (`frameSensitiveTests`) runs without it, as it runs without the harness's own macrotask.
    user: userEvent.setup(harness.skipMacrotaskWait ? { delay: null } : undefined),
    async setProps(next) {
      app!.setProps(next)
      await flush()
    },
    unmount: unmountApp,
  }
}
