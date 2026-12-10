import { afterEach, beforeEach, expect, vi } from 'vitest'
import { Carousel } from '@base-ui/react/carousel'
import { act, flushMicrotasks, screen } from '@mui/internal-test-utils'

/**
 * Shared by the Carousel suites. Upstream has no Carousel: `docs/design/log/carousel.md` (the
 * decisions, which win) and section 5 of `carousel-research.md` are the spec.
 *
 * A layout is the slide size and the viewport size on the scroll axis, in pixels. The browser lays
 * them out for real (the Viewport is a native scroll-snap container); jsdom has no layout, so the
 * tests that read positions, pages, `inert` or `data-in-view` run in Chromium only.
 */
export interface Layout {
  viewport: number
  slide: number
}

/** One slide per view: 200px slides in a 200px viewport. */
export const SINGLE: Layout = { viewport: 200, slide: 200 }
/** Three slides per view: 100px slides in a 300px viewport. */
export const THREE: Layout = { viewport: 300, slide: 100 }
/** Two and a half slides per view: the third slide is partly visible. */
export const PEEK: Layout = { viewport: 250, slide: 100 }

export interface CarouselProps {
  count?: number
  layout?: Layout
  rootProps?: Record<string, any>
  viewportProps?: Record<string, any>
  slideProps?: Record<number, Record<string, any>>
  /** Previous and Next, after the AutoplayControl. */
  controls?: boolean
  autoplayControl?: boolean
  autoplayControlProps?: Record<string, any>
  /** `'static'`: one Tab per slide written out; `'function'`: the TabList's page function. */
  tabs?: false | 'static' | 'function'
  tabListProps?: Record<string, any>
  value?: boolean
  /** A button "Action N" in every slide. */
  actions?: boolean
  /** A link "Link N" in every slide. */
  links?: boolean
  /** Buttons "before" and "after" outside the Root. */
  around?: boolean
}

/**
 * A carousel named "Featured" in the APG's order: AutoplayControl, Previous, Next, the Viewport
 * with its slides, the TabList, the Value. Every part has a `data-testid` of its name; slides are
 * `slide-0` to `slide-<count - 1>`.
 */
export function TestCarousel(props: CarouselProps) {
  const {
    count = 5,
    layout = SINGLE,
    rootProps = {},
    viewportProps = {},
    slideProps = {},
    controls = true,
    autoplayControl = false,
    autoplayControlProps = {},
    tabs = false,
    tabListProps = {},
    value = false,
    actions = false,
    links = false,
    around = false,
  } = props
  const vertical = rootProps.orientation === 'vertical'
  const viewportStyle = vertical
    ? { display: 'flex', flexDirection: 'column', width: '200px', height: `${layout.viewport}px` }
    : { display: 'flex', width: `${layout.viewport}px`, height: '100px' }
  const slideStyle = vertical
    ? { flex: `0 0 ${layout.slide}px`, height: `${layout.slide}px`, width: '200px' }
    : { flex: `0 0 ${layout.slide}px`, width: `${layout.slide}px`, height: '100px' }
  return (
    <div>
      {around ? (
        <button type="button" data-testid="before">
          before
        </button>
      ) : null}
      <Carousel.Root aria-label="Featured" data-testid="root" {...rootProps}>
        {autoplayControl ? (
          <Carousel.AutoplayControl data-testid="autoplay-control" {...autoplayControlProps} />
        ) : null}
        {controls ? <Carousel.Previous data-testid="previous" /> : null}
        {controls ? <Carousel.Next data-testid="next" /> : null}
        <Carousel.Viewport data-testid="viewport" style={viewportStyle} {...viewportProps}>
          {Array.from({ length: count }, (_, index) => (
            <Carousel.Slide
              key={index}
              data-testid={`slide-${index}`}
              style={slideStyle}
              {...slideProps[index]}
            >
              <span>Slide {index + 1}</span>
              {actions ? <button type="button">Action {index + 1}</button> : null}
              {links ? (
                <a href={`#carousel-link-${index + 1}`} data-testid={`link-${index}`}>
                  Link {index + 1}
                </a>
              ) : null}
            </Carousel.Slide>
          ))}
        </Carousel.Viewport>
        {tabs === 'static' ? (
          <Carousel.TabList data-testid="tablist" {...tabListProps}>
            {Array.from({ length: count }, (_, index) => (
              <Carousel.Tab key={index} page={index} data-testid={`tab-${index}`} />
            ))}
          </Carousel.TabList>
        ) : null}
        {tabs === 'function' ? (
          <Carousel.TabList data-testid="tablist" {...tabListProps}>
            {(_page: { index: number; start: number; end: number }, index: number) => (
              <Carousel.Tab key={index} page={index} data-testid={`tab-${index}`} />
            )}
          </Carousel.TabList>
        ) : null}
        {value ? <Carousel.Value data-testid="value" /> : null}
      </Carousel.Root>
      {around ? (
        <button type="button" data-testid="after">
          after
        </button>
      ) : null}
    </div>
  )
}

export const root = () => screen.getByTestId('root')
export const viewport = () => screen.getByTestId('viewport')
export const slide = (index: number) => screen.getByTestId(`slide-${index}`)
export const slides = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="slide-"]'))
export const previous = () => screen.getByTestId('previous')
export const next = () => screen.getByTestId('next')
export const autoplayControl = () => screen.getByTestId('autoplay-control')
export const tab = (index: number) => screen.getByTestId(`tab-${index}`)
export const tabs = () => screen.getAllByRole('tab')
export const inertSlides = () =>
  slides()
    .filter((element) => element.hasAttribute('inert'))
    .map((element) => element.getAttribute('data-testid'))

/** Emitted values and reasons, in order. */
export const values = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[0])
export const reasons = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map((call) => call[1].reason)

/** The scroll offset on the axis, as the browser reports it (negative from the start in RTL). */
export const offset = (vertical = false) =>
  vertical ? viewport().scrollTop : viewport().scrollLeft

/**
 * Waits real animation frames until the slides are measured: Next is enabled (the first page is
 * not the last). Frames rather than `waitFor`, because the rotation tests fake `setTimeout`.
 */
export async function untilMeasured() {
  for (let frame = 0; frame < 30 && next().getAttribute('aria-disabled') === 'true'; frame += 1) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve())
    })
    // eslint-disable-next-line no-await-in-loop
    await flushMicrotasks()
  }
  expect(next()).not.toHaveAttribute('aria-disabled', 'true')
}

/**
 * Fakes the timers the rotation runs on, and the clocks it reads its remaining time from, but not
 * `requestAnimationFrame`: the browser's scroll and resize observers keep their real frames.
 */
export function useRotationTimers() {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'],
    })
  })
  afterEach(() => {
    vi.useRealTimers()
  })
}

export async function tick(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
}

export { stubReducedMotion } from '../neutral/media'

export { setPageHidden } from '../neutral/visibility'

export { clickLands } from '../neutral/click'

const POINTER_CAPTURE = ['setPointerCapture', 'hasPointerCapture', 'releasePointerCapture'] as const

/**
 * Synthetic pointer events have no active pointer to capture, so the capture methods are replaced
 * for the drag tests, as upstream Slider's tests do. The moves and the release are fired on the
 * Viewport, where capture would send them, and bubble to the document.
 */
export function stubPointerCapture() {
  const descriptors = POINTER_CAPTURE.map((method) =>
    Object.getOwnPropertyDescriptor(Element.prototype, method),
  )
  POINTER_CAPTURE.forEach((method) => {
    Object.defineProperty(Element.prototype, method, {
      configurable: true,
      value: vi.fn(() => false),
    })
  })
  return () => {
    POINTER_CAPTURE.forEach((method, index) => {
      const descriptor = descriptors[index]
      if (descriptor) {
        Object.defineProperty(Element.prototype, method, descriptor)
      } else {
        Reflect.deleteProperty(Element.prototype, method)
      }
    })
  }
}

/** Records every value an attribute of `element` takes until `stop()`. */
export function recordAttribute(element: HTMLElement, name: string) {
  const seen: Array<string | null> = [element.getAttribute(name)]
  const observer = new MutationObserver(() => {
    seen.push(element.getAttribute(name))
  })
  observer.observe(element, { attributes: true, attributeFilter: [name] })
  return {
    seen,
    stop() {
      observer.disconnect()
    },
  }
}

/** Every `scroll` event's offset on the Viewport until `stop()`. */
export function recordScroll(element: HTMLElement) {
  const seen: number[] = []
  const listener = () => {
    seen.push(element.scrollLeft)
  }
  element.addEventListener('scroll', listener)
  return {
    seen,
    stop() {
      element.removeEventListener('scroll', listener)
    },
  }
}

export async function wait(milliseconds: number) {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds)
  })
}
