import { afterEach, beforeEach, vi } from 'vitest'
/**
 * Stands in for the `#test-utils` of `tests/ui-upstream/react`: the shared suites and helpers are the
 * upstream files, unchanged; only `createRenderer` (React Testing Library based) is replaced.
 */
import './matchers'
import { cloneElement, isElement } from './element'
import type { NeutralElement } from './element'
import * as adapter from '@hamur/ui-behavior-tests/adapter'
import { converter, mount } from '@hamur/ui-behavior-tests/adapter'

export { isJSDOM } from '@hamur/ui-behavior-tests/adapter'
export { createFormDataSpy } from '../../../ui-upstream/react/test/formData'
export { describeConformance } from '../../../ui-upstream/react/test/describeConformance'
export { mergeRefs } from '../../../ui-upstream/react/test/mergeRefs'
export { hiddenInputSizeTests } from '../../../ui-upstream/react/test/hiddenInputSizeTests'

/** `createRenderer({ clockOptions })`: the fake timer options (`shouldAdvanceTime`, `now`) of MUI's clock. */
interface ClockOptions {
  shouldAdvanceTime?: boolean
  now?: number | Date
  advanceTimeDelta?: number
}

/** The subset of MUI's fake `clock` the shared suites use. */
function createClock(options: ClockOptions = {}) {
  return {
    withFakeTimers() {
      beforeEach(() => {
        vi.useFakeTimers({
          shouldAdvanceTime: options.shouldAdvanceTime,
          advanceTimeDelta: options.advanceTimeDelta,
          now: options.now,
        })
      })
      afterEach(() => {
        vi.useRealTimers()
      })
    },
    // React's clock runs inside `act`, which renders what a timer changed before the call returns.
    tick(milliseconds: number) {
      vi.advanceTimersByTime(milliseconds)
      ;(adapter as { flushSync?: () => void }).flushSync?.()
    },
    async tickAsync(milliseconds: number) {
      await vi.advanceTimersByTimeAsync(milliseconds)
      ;(adapter as { flushSync?: () => void }).flushSync?.()
    },
    runToLast() {
      vi.runOnlyPendingTimers()
      ;(adapter as { flushSync?: () => void }).flushSync?.()
    },
  }
}

export interface CreateRendererResult {
  clock: ReturnType<typeof createClock>
  render(
    element: NeutralElement,
    renderOptions?: { container?: HTMLElement },
  ): Promise<{
    container: HTMLElement
    user: any
    setProps(props: object): Promise<void>
    /** Upstream's async `setProps`; updates here are awaited anyway. */
    setPropsAsync(props: object): Promise<void>
    rerender(element: NeutralElement): Promise<void>
    unmount(): void
  }>
  renderToString(element: NeutralElement, renderOptions?: { container?: HTMLElement }): any
}

export function createRenderer(
  options: { clockOptions?: ClockOptions } = {},
): CreateRendererResult {
  return {
    clock: createClock(options.clockOptions),
    async render(element, renderOptions) {
      // `current` is the element the next render shows; `setProps` clones the one rendered first.
      const state = { element }
      const mounted = await mount(
        (props: { revision?: number }) => {
          // Reading `revision` is what re-runs this function when `rerender`/`setProps` bump it.
          void props.revision
          return converter.node(state.element)
        },
        { revision: 0 },
        renderOptions,
      )
      let revision = 0
      const update = async (next: NeutralElement) => {
        state.element = next
        revision += 1
        await mounted.setProps({ revision })
      }
      return {
        container: mounted.container,
        user: mounted.user,
        unmount: mounted.unmount,
        rerender: update,
        setProps: (props) => update(cloneElement(element, props)),
        setPropsAsync: (props) => update(cloneElement(element, props)),
      }
    },
    /**
     * Upstream's server render and `hydrate`, when the adapter exports `renderToString(element,
     * options)`. It returns what the adapter returns: `{ container, hydrate }`, or a promise of it
     * for a framework whose server renderer is asynchronous.
     */
    renderToString(element, renderOptions) {
      const serverRender = (adapter as { renderToString?: CreateRendererResult['renderToString'] })
        .renderToString
      if (!serverRender) {
        throw new Error(
          'Base UI test: this adapter has no `renderToString`, so the server rendering tests cannot ' +
            'run. Export one from the adapter file (see `@hamur/ui-behavior-tests/adapter`).',
        )
      }
      return serverRender(element, renderOptions)
    },
  }
}

export { isElement }

// Shared upstream suites and helpers, unchanged.
export * from '../../../ui-upstream/react/test/wait'
export {
  enterWithMouse,
  firePointer,
  moveMouse,
  pressWithScreenReader,
  pressWithTouch,
} from '../../../ui-upstream/react/test/pointer'
export { pasteText } from '../../../ui-upstream/react/test/clipboard'
export { mockRuntimeLocale } from '../../../ui-upstream/react/test/mockRuntimeLocale'
export { waitForPositioned } from '../../../ui-upstream/react/test/waitForPositioned'
export { hiddenInputTypeTests } from '../../../ui-upstream/react/test/hiddenInputTypeTests'
export { popupConformanceTests } from '../../../ui-upstream/react/test/popupConformanceTests'
export { popupFocusPropsTests } from '../../../ui-upstream/react/test/popupFocusPropsTests'
export { detachedTriggersConformanceTests } from '../../../ui-upstream/react/test/detachedTriggersConformanceTests'
export { dialogRootSharedTests } from '../../../ui-upstream/react/test/dialogRootSharedTests'
export { isScrollLocked } from '../../../ui-upstream/react/test/scrollLock'
export { popupListConformanceTests } from '../../../ui-upstream/react/test/popupListConformanceTests'
export { positionerConformanceTests } from '../../../ui-upstream/react/test/positionerConformanceTests'
export { viewportConformanceTests } from '../../../ui-upstream/react/test/viewportConformanceTests'
export { resetBrowserPointer } from '../../../ui-upstream/react/test/resetBrowserPointer'
export { advanceReactClock } from '../../../ui-upstream/react/test/advanceReactClock'

/** A compile-time assertion upstream; nothing to check at run time. */
export function expectType<Expected, Actual = Expected>(_actual?: Actual | Expected) {}
