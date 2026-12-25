import * as React from 'react'
import { afterEach, beforeEach, expect, vi } from 'vitest'
import { Tour } from '@base-ui/react/tour'
import { act, flushMicrotasks, screen, waitFor } from '@mui/internal-test-utils'

/**
 * Shared by the Tour suites. Upstream has no tour: the decisions in `docs/design/log/tour.md` are
 * the spec.
 *
 * `Page` renders the elements a tour points at: buttons "before" and "after" around three targets
 * (`#target-one` to `#target-three`), an optional separate spotlight element (`#spot`) and an
 * optional area (`#form-target`) holding an input, a textarea, a contenteditable, a listbox and a
 * button. `hidden` leaves targets out (a late or missing target); `sized` gives each target a
 * 120 by 40 rectangle at (100, 100), since jsdom measures every element as 0 by 0 and a zero-size
 * target is centered without a hole (decision 24).
 *
 * `TourDemo` renders the Page and a Root whose function child writes the Trigger and every part
 * (test ids `trigger`, `backdrop`, `spotlight`, `positioner`, `popup`, `arrow`, `title`,
 * `description`, `progress`, `previous`, `next`, `skip`, `close`); the Title and Description show
 * the step's `data`. `ControlledTour` holds `open` and `step` in state and passes every change to
 * the spies before applying it, unless canceled.
 */
export interface StepData {
  title: string
  body: string
}

export const STEPS = [
  { id: 'one', target: '#target-one', data: { title: 'Welcome', body: 'The first control.' } },
  { id: 'two', target: '#target-two', data: { title: 'Search', body: 'The second control.' } },
  { id: 'three', target: '#target-three', data: { title: 'Settings', body: 'The third control.' } },
]

export function steps(overrides: Record<string, Record<string, any>> = {}) {
  return STEPS.map((step) => ({ ...step, ...overrides[step.id] }))
}

export const RECT = { x: 100, y: 100, width: 120, height: 40 }

/** Gives an element a measured box in jsdom, where every rectangle is 0 by 0. */
export function stubRect(element: Element, rect = RECT) {
  const box = {
    ...rect,
    top: rect.y,
    left: rect.x,
    right: rect.x + rect.width,
    bottom: rect.y + rect.height,
    toJSON() {
      return this
    },
  }
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => box,
  })
  Object.defineProperty(element, 'getClientRects', {
    configurable: true,
    value: () => [box],
  })
}

export function virtualElement(rect = RECT) {
  const box = {
    ...rect,
    top: rect.y,
    left: rect.x,
    right: rect.x + rect.width,
    bottom: rect.y + rect.height,
  }
  return { getBoundingClientRect: () => box }
}

export interface PageProps {
  hidden?: string[]
  sized?: boolean
  spot?: boolean
  form?: boolean
  describedBy?: string
  targetRef?: { current: Element | null }
}

export function Page(props: PageProps) {
  const { hidden = [], sized = false, spot = false, form = false, describedBy, targetRef } = props
  const measure = (id: string) => (element: HTMLElement | null) => {
    if (element && sized) {
      stubRect(element)
    }
    if (id === 'target-one' && targetRef) {
      targetRef.current = element
    }
  }
  const target = (id: string, label: string) =>
    hidden.includes(id) ? null : (
      <button
        type="button"
        id={id}
        data-testid={id}
        aria-describedby={describedBy}
        ref={measure(id)}
      >
        {label}
      </button>
    )
  return (
    <div data-testid="page">
      <button type="button" data-testid="before">
        before
      </button>
      {target('target-one', 'Target one')}
      {target('target-two', 'Target two')}
      {target('target-three', 'Target three')}
      {spot ? (
        <div id="spot" data-testid="spot" ref={measure('spot')}>
          spot
        </div>
      ) : null}
      {form ? (
        <div id="form-target" data-testid="form-target" ref={measure('form-target')}>
          <input data-testid="text-input" />
          <input type="radio" data-testid="radio" />
          <input type="range" data-testid="range" />
          <textarea data-testid="textarea" />
          <div data-testid="editable" contentEditable suppressContentEditableWarning tabIndex={0}>
            editable
          </div>
          <div data-testid="listbox" role="listbox" tabIndex={0}>
            <div role="option" aria-selected="true">
              option
            </div>
          </div>
          <button type="button" data-testid="plain-button">
            plain
          </button>
        </div>
      ) : null}
      <button type="button" data-testid="after">
        after
      </button>
    </div>
  )
}

export interface TourDemoProps {
  steps?: any[]
  rootProps?: Record<string, any>
  triggerProps?: Record<string, any>
  portalProps?: Record<string, any>
  backdropProps?: Record<string, any>
  spotlightProps?: Record<string, any>
  positionerProps?: Record<string, any>
  popupProps?: Record<string, any>
  arrowProps?: Record<string, any>
  titleProps?: Record<string, any>
  descriptionProps?: Record<string, any>
  progressProps?: Record<string, any>
  previousProps?: Record<string, any>
  nextProps?: Record<string, any>
  skipProps?: Record<string, any>
  closeProps?: Record<string, any>
  pageProps?: PageProps
  trigger?: boolean
  title?: boolean
  description?: boolean
  page?: boolean
  /** Rendered instead of the Page (the Chromium suites' laid-out boxes). */
  scene?: any
  onRenderChild?: (state: any) => void
}

export function TourDemo(props: TourDemoProps) {
  const {
    steps: list = STEPS,
    rootProps = {},
    triggerProps = {},
    portalProps = {},
    backdropProps = {},
    spotlightProps = {},
    positionerProps = {},
    popupProps = {},
    arrowProps = {},
    titleProps = {},
    descriptionProps = {},
    progressProps = {},
    previousProps = {},
    nextProps = {},
    skipProps = {},
    closeProps = {},
    pageProps = {},
    trigger = true,
    title = true,
    description = true,
    page = true,
    scene,
    onRenderChild,
  } = props
  return (
    <div>
      {page ? (scene ?? <Page {...pageProps} />) : null}
      <Tour.Root steps={list} {...rootProps}>
        {(state: any) => {
          onRenderChild?.(state)
          const data = state.step?.data as StepData | undefined
          return (
            <React.Fragment>
              {trigger ? (
                <Tour.Trigger data-testid="trigger" {...triggerProps}>
                  Start tour
                </Tour.Trigger>
              ) : null}
              <Tour.Portal {...portalProps}>
                <Tour.Backdrop data-testid="backdrop" {...backdropProps} />
                <Tour.Spotlight data-testid="spotlight" {...spotlightProps} />
                <Tour.Positioner data-testid="positioner" {...positionerProps}>
                  <Tour.Popup data-testid="popup" {...popupProps}>
                    <Tour.Arrow data-testid="arrow" {...arrowProps} />
                    {title ? (
                      <Tour.Title data-testid="title" {...titleProps}>
                        {data?.title}
                      </Tour.Title>
                    ) : null}
                    {description ? (
                      <Tour.Description data-testid="description" {...descriptionProps}>
                        {data?.body}
                      </Tour.Description>
                    ) : null}
                    <Tour.Progress data-testid="progress" {...progressProps} />
                    <Tour.Previous data-testid="previous" {...previousProps} />
                    <Tour.Next data-testid="next" {...nextProps} />
                    <Tour.Skip data-testid="skip" {...skipProps} />
                    <Tour.Close data-testid="close" {...closeProps} />
                  </Tour.Popup>
                </Tour.Positioner>
              </Tour.Portal>
            </React.Fragment>
          )
        }}
      </Tour.Root>
    </div>
  )
}

export interface ControlledTourProps extends TourDemoProps {
  initialOpen?: boolean
  initialStep?: string
  onOpenChange?: (open: boolean, details: any) => void
  onStepChange?: (step: string, details: any) => void
}

export function ControlledTour(props: ControlledTourProps) {
  const {
    initialOpen = false,
    initialStep = 'one',
    onOpenChange,
    onStepChange,
    rootProps = {},
    ...rest
  } = props
  const [open, setOpen] = React.useState(initialOpen)
  const [step, setStep] = React.useState(initialStep)
  return (
    <TourDemo
      {...rest}
      rootProps={{
        ...rootProps,
        open,
        step,
        onOpenChange: (next: boolean, details: any) => {
          onOpenChange?.(next, details)
          if (!details.isCanceled) {
            setOpen(next)
          }
        },
        onStepChange: (next: string, details: any) => {
          onStepChange?.(next, details)
          if (!details.isCanceled) {
            setStep(next)
          }
        },
      }}
    />
  )
}

/** Leaves the `reveal` step's target out of the Page until `onStepChange` requests that step. */
export function RevealOnStep(props: TourDemoProps & { reveal: string }) {
  const { reveal, rootProps = {}, ...rest } = props
  const [revealed, setRevealed] = React.useState(false)
  return (
    <TourDemo
      {...rest}
      pageProps={{ ...rest.pageProps, hidden: revealed ? [] : [`target-${reveal}`] }}
      rootProps={{
        ...rootProps,
        onStepChange: (step: string, details: any) => {
          rootProps.onStepChange?.(step, details)
          if (step === reveal) {
            setRevealed(true)
          }
        },
      }}
    />
  )
}

export const trigger = () => screen.getByTestId('trigger')
export const popup = () => screen.getByTestId('popup')
export const queryPopup = () => screen.queryByTestId('popup')
export const positioner = () => screen.getByTestId('positioner')
export const backdrop = () => screen.getByTestId('backdrop')
export const title = () => screen.getByTestId('title')
export const description = () => screen.getByTestId('description')
export const progress = () => screen.getByTestId('progress')
export const previous = () => screen.getByTestId('previous')
export const next = () => screen.getByTestId('next')
export const skip = () => screen.getByTestId('skip')
export const closeButton = () => screen.getByTestId('close')
export const byId = (testId: string) => screen.getByTestId(testId)

/** Opens the tour with a Trigger press and waits for the first step's popup. */
export async function openTour(user: any, text = '1 of 3') {
  await user.click(trigger())
  await waitForStep(text)
  await waitFor(() => {
    expect(popup().contains(document.activeElement)).toBe(true)
  })
}

export async function waitForStep(text: string) {
  await waitFor(() => {
    expect(screen.getByTestId('progress')).toHaveTextContent(text)
  })
}

export async function waitForClosed() {
  await waitFor(() => {
    expect(screen.queryByTestId('popup')).toBe(null)
  })
}

export async function nextFrame() {
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve())
  })
}

/** Lets effects, observers batched to a frame and transitions run; for a negative assertion. */
export async function settle(frames = 3) {
  for (let frame = 0; frame < frames; frame += 1) {
    // eslint-disable-next-line no-await-in-loop
    await act(async () => {
      if (vi.isFakeTimers()) {
        await vi.advanceTimersByTimeAsync(0)
      } else {
        await nextFrame()
      }
    })
    // eslint-disable-next-line no-await-in-loop
    await flushMicrotasks()
  }
}

/** The tokens of an element's `aria-describedby`. */
export const describedBy = (element: Element) =>
  (element.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)

/** Hidden from assistive technology the way `markOthers` hides: `aria-hidden` or `inert` on it or an ancestor. */
export function isHiddenFromAT(element: Element) {
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (node.getAttribute('aria-hidden') === 'true' || node.hasAttribute('inert')) {
      return true
    }
  }
  return false
}

const fakeFrame = (callback: FrameRequestCallback) =>
  setTimeout(() => callback(performance.now()), 0) as unknown as number
const cancelFakeFrame = (handle: number) => clearTimeout(handle)

/**
 * Fakes the timers `targetTimeout` runs on and the clocks. jsdom runs `requestAnimationFrame` on
 * the faked timers, so frames are replaced too: each one is a fake zero-delay timeout, which
 * `tick()` and `settle()` run without spending any of the step's timeout. `user` is not used under
 * these timers (its own delays run on `setTimeout`); presses go through `fireEvent`.
 */
export function useTargetTimers() {
  let original: { request: typeof requestAnimationFrame; cancel: typeof cancelAnimationFrame }
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'],
    })
    original = { request: window.requestAnimationFrame, cancel: window.cancelAnimationFrame }
    vi.stubGlobal('requestAnimationFrame', fakeFrame)
    vi.stubGlobal('cancelAnimationFrame', cancelFakeFrame)
    window.requestAnimationFrame = fakeFrame
    window.cancelAnimationFrame = cancelFakeFrame
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    window.requestAnimationFrame = original.request
    window.cancelAnimationFrame = original.cancel
    vi.useRealTimers()
  })
}

export async function tick(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
  await settle()
}

/** Defines `Element.prototype.scrollIntoView` (jsdom has none) as a spy for the test. */
export function useScrollIntoViewSpy() {
  const spy = vi.fn()
  let had = false
  let original: unknown
  beforeEach(() => {
    spy.mockReset()
    had = 'scrollIntoView' in Element.prototype
    original = (Element.prototype as any).scrollIntoView
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      writable: true,
      value: spy,
    })
  })
  afterEach(() => {
    if (had) {
      Object.defineProperty(Element.prototype, 'scrollIntoView', {
        configurable: true,
        writable: true,
        value: original,
      })
    } else {
      Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
    }
  })
  return spy
}

/** The `onStepChange` and `onOpenChange` spies, with the order in which they fired. */
export function recordChanges() {
  const order: string[] = []
  const onStepChange = vi.fn((step: string, details: any) => {
    order.push(`step:${step}:${details.reason}`)
  })
  const onOpenChange = vi.fn((open: boolean, details: any) => {
    order.push(`open:${open}:${details.reason}`)
  })
  return { order, onStepChange, onOpenChange }
}

/** A fixed box at (200, 150), 100 by 40, unless `style` moves or sizes it. */
export function Box(props: { id: string; style?: Record<string, string>; children?: any }) {
  const { id, style = {}, children } = props
  return (
    <button
      type="button"
      id={id}
      data-testid={id}
      style={{
        position: 'fixed',
        left: '200px',
        top: '150px',
        width: '100px',
        height: '40px',
        padding: '0px',
        border: '0px',
        margin: '0px',
        ...style,
      }}
    >
      {children ?? id}
    </button>
  )
}

/** A px custom property of an element, as a number. */
export const cssPx = (element: Element, name: string) =>
  parseFloat(getComputedStyle(element).getPropertyValue(name))

/** The four corners of `--spotlight-radius` (top-left, top-right, bottom-right, bottom-left). */
export const cssRadii = (element: Element) =>
  getComputedStyle(element)
    .getPropertyValue('--spotlight-radius')
    .trim()
    .split(/\s+/)
    .map((value) => parseFloat(value))

/** The hole the CSS variables describe. */
export const hole = (element: Element) => ({
  x: cssPx(element, '--spotlight-x'),
  y: cssPx(element, '--spotlight-y'),
  width: cssPx(element, '--spotlight-width'),
  height: cssPx(element, '--spotlight-height'),
})

/** An element's box grown by `padding` on each side. */
export function grown(element: Element, padding: number) {
  const rect = element.getBoundingClientRect()
  return {
    x: rect.left - padding,
    y: rect.top - padding,
    width: rect.width + 2 * padding,
    height: rect.height + 2 * padding,
  }
}

export function expectRectClose(
  actual: { x: number; y: number; width: number; height: number },
  expected: { x: number; y: number; width: number; height: number },
) {
  expect(actual.x).toBeCloseTo(expected.x, 0)
  expect(actual.y).toBeCloseTo(expected.y, 0)
  expect(actual.width).toBeCloseTo(expected.width, 0)
  expect(actual.height).toBeCloseTo(expected.height, 0)
}
