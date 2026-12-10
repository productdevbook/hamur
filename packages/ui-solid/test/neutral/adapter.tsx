/// <reference types="vite/client" />
/**
 * The Solid side of the neutral test layer (`@hamur/ui-behavior-tests/neutral`): mounts,
 * server-renders and hydrates neutral elements (the tree itself is `./tree.ts`) and supplies the
 * flushing helpers the upstream tests need.
 */
import { createStore, flush as solidFlush } from 'solid-js'
import { hydrate as solidHydrate, render as solidRender } from '@solidjs/web'
import { afterEach, beforeEach, vi } from 'vitest'
import { configure, fireEvent as domFireEvent, waitFor as domWaitFor } from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
// Upstream's setup registers jest-dom's matchers. Without them a Chromium run gets the
// `@vitest/browser` `toHaveStyle`, which appends its expected style to `<body>` on every call: a
// failing check inside `waitFor` then wakes `waitFor`'s MutationObserver again, checks loop in
// microtasks, and a fake clock never advances to the frame they wait for.
import '@testing-library/jest-dom/vitest'
import { converter, renderRoot } from './tree'
import { frameSensitiveTests } from '../../../../tests/ui/src/neutral/frameSensitive'

export { converter }
import { installNeutralMatchers } from '../../../../tests/ui/src/neutral/matchers'

// The Solid plugin registers jest-dom's matchers in test mode, which would replace the neutral ones.
installNeutralMatchers()

export { screen } from '@testing-library/dom'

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

beforeEach(({ task }) => {
  if (frameSensitiveTests.includes(task.name)) {
    harness.skipFrameWait = true
    harness.skipMacrotaskWait = true
  }
})

afterEach(() => {
  harness.skipFrameWait = false
  harness.skipMacrotaskWait = false
})

async function macrotask() {
  if (!vi.isFakeTimers() && !harness.skipMacrotaskWait) {
    await new Promise((resolve) => {
      setTimeout(resolve, 0)
    })
  }
}

/** Resolves after the next animation frame, which is when work a mount queued with `requestAnimationFrame` has run. */
async function frame() {
  // A test that replaces `requestAnimationFrame` never sees it fire, so give up after a while.
  await new Promise((resolve) => {
    requestAnimationFrame(resolve)
    setTimeout(resolve, 40)
  })
}

/**
 * Applies pending updates now. Solid batches signal writes to a microtask: after a click handler
 * writes, the DOM is unchanged until `flush()` (BN-195, As built, 3). The fake clock's `tick`
 * calls it, as React's `act` renders what a timer changed.
 */
export function flushSync() {
  solidFlush()
}

/** Errors a mounted tree's boundary caught that no flush has thrown yet. */
const failures: Array<{ error: unknown }> = []

function throwFailure() {
  const failure = failures.shift()
  failures.length = 0
  if (failure) {
    throw failure.error
  }
}

/**
 * `flush()` and a microtask, so the effect applies the flush queued have run too. Throws what a
 * render threw meanwhile.
 */
export async function flush() {
  solidFlush()
  await Promise.resolve()
  solidFlush()
  throwFailure()
}

/** React's `act`: runs the callback, flushes Solid, and ends with a macrotask (BN-195, 3). */
export async function act(callback: () => unknown) {
  await callback()
  await flush()
  await macrotask()
}

/** `@testing-library/react` drains a macrotask after each `waitFor`, which upstream tests rely on. */
export const waitFor: typeof domWaitFor = async (callback, options) => {
  const result = await domWaitFor(callback, options)
  await macrotask()
  return result
}

export function randomStringValue() {
  return `r${Math.random().toString(36).slice(2)}`
}

// `@testing-library/react` runs every user-event call inside `act`; this is the Solid analogue,
// so `await user.click()` leaves the DOM updated.
configure({
  asyncWrapper: async (callback) => {
    const result = await callback()
    await flush()
    await macrotask()
    // React's `act` renders for longer than a real frame, so work an interaction deferred to the
    // next frame has landed when the call resolves. Solid flushes in microtasks, well before it.
    // The tests of `frameSensitiveTests` look at a state that lasts a frame, so they skip this.
    if (!isJSDOM && !vi.isFakeTimers() && !harness.skipFrameWait) {
      await frame()
      await flush()
    }
    return result
  },
})

// `@testing-library/react` fires the variant React listens to next to these.
const COMPANIONS: Record<string, string> = {
  focus: 'focusIn',
  blur: 'focusOut',
  mouseEnter: 'mouseOver',
  mouseLeave: 'mouseOut',
  pointerEnter: 'pointerOver',
  pointerLeave: 'pointerOut',
}

/**
 * `fireEvent` from @testing-library/dom followed by a flush, as React's `fireEvent` renders before
 * it returns. React's `onChange` of a text control runs for the `input` and the `change` event, so
 * `fireEvent.change` on one also dispatches `input` (what a Solid `onInput` hears).
 */
export const fireEvent = new Proxy(
  async (element: Element | Window | Document, event: Event) => {
    const result = domFireEvent(element as Element, event)
    await flush()
    return result
  },
  {
    get(target, property, receiver) {
      if (typeof property !== 'string' || !(property in domFireEvent)) {
        return Reflect.get(target, property, receiver)
      }
      const fire = (domFireEvent as any)[property]
      return async (element: Element, init?: object) => {
        const result = fire(element, init)
        if (property === 'change' && isTextControl(element)) {
          domFireEvent.input(element, init)
        }
        const companion = COMPANIONS[property]
        if (companion) {
          ;(domFireEvent as any)[companion](element, init)
        }
        await flush()
        return result
      }
    },
  },
) as any

function isTextControl(element: Element) {
  return (
    element.tagName === 'TEXTAREA' ||
    (element.tagName === 'INPUT' &&
      !['checkbox', 'radio', 'file'].includes((element as HTMLInputElement).type))
  )
}

// ---------------------------------------------------------------------------------------------
// Mounting
// ---------------------------------------------------------------------------------------------

const mounted: Array<() => void> = []

afterEach(() => {
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
  vi.resetAllMocks()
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

export interface MountResult<P extends object> {
  container: HTMLElement
  user: ReturnType<typeof userEvent.setup>
  /** Writes the root's props store and flushes. */
  setProps(next: Partial<P>): Promise<void>
  unmount(): void
}

/**
 * Renders `factory(props)` with Solid's `render`, or with `hydrate` over the server markup already
 * in `options.container`. `props` is a store: `setProps` writes it, and the root re-runs the
 * factory and reconciles. Rejects when the first render throws, as React's `render` does; a
 * hydration that warns rejects too.
 */
export async function mount<P extends object>(
  factory: (props: P) => unknown,
  initialProps: P = {} as P,
  options: { container?: HTMLElement; hydrate?: boolean } = {},
): Promise<MountResult<P>> {
  // As `@testing-library/react`, a given container is used as it is and left in place.
  const ownContainer = !options.container
  const container = options.container ?? document.body.appendChild(document.createElement('div'))
  const [props, setProps] = createStore({ ...initialProps } as Record<string, any>) as unknown as [
    P,
    (update: (draft: P) => void) => void,
  ]
  let dispose: (() => void) | undefined
  let unmounted = false
  const unmount = () => {
    if (unmounted) {
      return
    }
    unmounted = true
    try {
      dispose?.()
    } finally {
      if (ownContainer) {
        container.remove()
      }
    }
  }
  mounted.push(unmount)
  // The error boundary of `renderRoot` hands a render error to `failures`, which the next flush
  // throws, as React's `render` and `act` throw what a render threw.
  const root = () =>
    renderRoot(
      () => factory(props),
      (error) => failures.push({ error }),
    )
  dispose = options.hydrate ? hydrateInto(root, container) : solidRender(root, container)
  try {
    await flush()
    // As `@testing-library/react` renders inside `act`: it ends with a macrotask, so work that
    // takes a few microtasks after the first flush (Floating UI's positioning) is done.
    await macrotask()
  } catch (error) {
    unmount()
    throw error
  }
  return {
    container,
    // user-event ends every call with a `setTimeout(0)`; a test of a state that lasts a frame or two
    // (`frameSensitiveTests`) runs without it, as it runs without the harness's own macrotask.
    user: userEvent.setup(harness.skipMacrotaskWait ? { delay: null } : undefined),
    async setProps(next) {
      setProps((draft) => {
        Object.assign(draft, next)
      })
      await flush()
    },
    unmount,
  }
}

// ---------------------------------------------------------------------------------------------
// Server rendering and hydration
// ---------------------------------------------------------------------------------------------

export interface ServerRender {
  /** What `renderToString` of the server build of `@solidjs/web` returned. */
  html: string
  /** `generateHydrationScript()`: the page script that sets up `_$HY` for `hydrate`. */
  script: string
}

const SERVER_RENDER = Symbol.for('hamur/solid-ssr-render')

/**
 * Upstream's `ReactDOMServer.renderToString`: the server copy of the layer (`./server.ts?bnssr`)
 * renders the element with `renderToString` of the server build of `@solidjs/web`. The test files
 * that render on the server load that copy first (`vitest.neutral.config.mts`).
 */
export function renderServerMarkup(element: unknown): ServerRender {
  const render = (globalThis as any)[SERVER_RENDER] as
    | ((element: unknown) => ServerRender)
    | undefined
  if (!render) {
    throw new Error(
      'Base UI test: the server copy of the layer (test/neutral/server.ts) is not loaded, so the ' +
        'test cannot render on the server. `vitest.neutral.config.mts` loads it into the test ' +
        'files that mention `renderToString` or `react-dom/server`.',
    )
  }
  const rendered = render(element)
  hydrationScript = rendered.script
  return rendered
}

const SCRIPT_BODY = /<script[^>]*>([\s\S]*)<\/script>/

/** Runs the page script of a server render; jsdom does not run inline scripts. */
function installHydrationScript(script: string) {
  // oxlint-disable-next-line no-underscore-dangle
  delete (globalThis as { _$HY?: unknown })._$HY
  const body = SCRIPT_BODY.exec(script)?.[1]
  if (body) {
    // A page runs it as a classic script, which is what `Function` makes of it.
    // oxlint-disable-next-line no-new-func
    new Function(body)()
  }
}

/**
 * The page script of the last server render (`generateHydrationScript()`, the same for every
 * render without async data).
 */
let hydrationScript = ''

/**
 * Solid's `hydrate` over the server markup in `container`. What Solid warns while it hydrates (a
 * hydration key with no server node, a tag mismatch, server nodes nothing claimed) fails the test
 * from the next flush, as React reports a hydration mismatch.
 */
function hydrateInto(root: () => unknown, container: HTMLElement) {
  installHydrationScript(hydrationScript)
  const warnings: string[] = []
  const warn = console.warn
  console.warn = (...args: unknown[]) => {
    if (typeof args[0] === 'string' && /hydrat/i.test(args[0])) {
      warnings.push(args.map(String).join(' '))
    }
    warn.apply(console, args)
  }
  try {
    return solidHydrate(root as () => any, container)
  } finally {
    console.warn = warn
    if (warnings.length > 0) {
      failures.push({
        error: new Error(`Base UI test: the hydration warned:\n${warnings.join('\n')}`),
      })
    }
  }
}

// Upstream's renderer removes its server container after each test, hydrated or not.
const serverContainers = new Set<HTMLElement>()
afterEach(() => {
  serverContainers.forEach((container) => container.remove())
  serverContainers.clear()
})

/** Puts the server markup of `element` in `container`, with its page script for `hydrate`. */
export function writeServerMarkup(container: HTMLElement, element: unknown) {
  const { html } = renderServerMarkup(element)
  container.innerHTML = html
  return html
}

/**
 * `createRenderer().renderToString` of the neutral layer: puts the server markup of `element` in
 * a container in the document; `hydrate()` hydrates it with the same element and resolves like
 * `render`.
 */
export function renderToString(element: unknown, options?: { container?: HTMLElement }) {
  const container = options?.container ?? document.createElement('div')
  if (!container.isConnected) {
    document.body.append(container)
    serverContainers.add(container)
  }
  writeServerMarkup(container, element)
  return {
    container,
    hydrate: () => hydrateElement(element, container),
  }
}

/** Hydrates the server markup of `element` in `container`. */
export function hydrateElement(element: unknown, container: HTMLElement) {
  return mount(() => converter.node(element as any), {}, { container, hydrate: true })
}
