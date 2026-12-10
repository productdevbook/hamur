import { REASONS, createChangeEventDetails } from './events'
import type { ChangeEventDetails } from './events'
import { formatPaginationLabel } from './pagination'
import { SCROLL_EDGE_TOLERANCE_PX, getMaxScrollOffset, normalizeScrollOffset } from './scroll-edges'

/**
 * The pure decisions of Carousel, a component upstream does not have: the snap positions and pages
 * of a measured layout, the slide a scroll position settles on, the targets of Previous, Next and
 * rotation, which slides are in view and inert, the rotation state, the tab list's keys, the texts
 * and the change details. Every length is a number on the scroll axis, measured from the start
 * edge (the right edge in RTL), so nothing here reads the DOM.
 */

export type CarouselOrientation = 'horizontal' | 'vertical'
export type CarouselAlign = 'start' | 'center' | 'end'
export type CarouselSlidesPerMove = 'auto' | number
export type CarouselOffscreenSlides = 'inert' | 'interactive'

export type CarouselChangeReason =
  | typeof REASONS.previousPress
  | typeof REASONS.nextPress
  | typeof REASONS.itemPress
  | typeof REASONS.keyboard
  | typeof REASONS.scroll
  | typeof REASONS.drag
  | typeof REASONS.autoplay
  | typeof REASONS.imperativeAction
  | typeof REASONS.missing
  | typeof REASONS.none

export type CarouselPlayingChangeReason =
  | typeof REASONS.autoplayPress
  | typeof REASONS.focusIn
  | typeof REASONS.initial
  | typeof REASONS.autoplay
  | typeof REASONS.previousPress
  | typeof REASONS.nextPress
  | typeof REASONS.itemPress
  | typeof REASONS.keyboard
  | typeof REASONS.scroll
  | typeof REASONS.drag
  | typeof REASONS.imperativeAction

export type CarouselChangeEventDetails = ChangeEventDetails<CarouselChangeReason> & {
  /** The page of the new value, 0-based. */
  page: number
  pageCount: number
}

export type CarouselPlayingChangeEventDetails = ChangeEventDetails<CarouselPlayingChangeReason>

export function createCarouselChangeDetails(
  reason: CarouselChangeReason,
  options: {
    page: number
    pageCount: number
    event?: Event | undefined
    trigger?: Element | undefined
  },
): CarouselChangeEventDetails {
  return createChangeEventDetails(reason, options.event, options.trigger, {
    page: options.page,
    pageCount: options.pageCount,
  }) as CarouselChangeEventDetails
}

export function createCarouselPlayingChangeDetails(
  reason: CarouselPlayingChangeReason,
  options: { event?: Event | undefined; trigger?: Element | undefined } = {},
): CarouselPlayingChangeEventDetails {
  return createChangeEventDetails(reason, options.event, options.trigger)
}

// ---------------------------------------------------------------------------------------------
// Scroll axis
// ---------------------------------------------------------------------------------------------

/** Whether the scroll axis runs against the coordinates: horizontal in RTL. */
export function isCarouselAxisReversed(orientation: CarouselOrientation, rtl: boolean) {
  return orientation === 'horizontal' && rtl
}

/**
 * The distance scrolled from the start edge, from `scrollLeft` or `scrollTop`: negated when the
 * axis is reversed (RTL's `scrollLeft` runs from 0 to `-max`), then clamped to `0..max` and
 * snapped to an edge within `SCROLL_EDGE_TOLERANCE_PX`.
 */
export function normalizeCarouselScrollOffset(
  scroll: number,
  options: { max: number; orientation: CarouselOrientation; rtl: boolean },
) {
  const reversed = isCarouselAxisReversed(options.orientation, options.rtl)
  return normalizeScrollOffset(reversed ? -scroll : scroll, options.max)
}

/** The `scrollLeft` or `scrollTop` that puts the start edge at `position`. */
export function getCarouselScrollPosition(
  position: number,
  options: { orientation: CarouselOrientation; rtl: boolean },
) {
  return isCarouselAxisReversed(options.orientation, options.rtl) && position !== 0
    ? -position
    : position
}

/**
 * A slide's offset from the start of the scrolled content and its size, from its rect and the
 * Viewport's (the edges of its padding box) on the axis, and the normalized scroll offset.
 */
export function measureCarouselSlide(options: {
  slideStart: number
  slideEnd: number
  viewportStart: number
  viewportEnd: number
  scrollOffset: number
  reversed: boolean
}): CarouselSlideRect {
  const offset = options.reversed
    ? options.viewportEnd - options.slideEnd + options.scrollOffset
    : options.slideStart - options.viewportStart + options.scrollOffset
  return { offset, size: Math.max(0, options.slideEnd - options.slideStart) }
}

// ---------------------------------------------------------------------------------------------
// Layout and pages
// ---------------------------------------------------------------------------------------------

export interface CarouselSlideRect {
  /** From the start of the scrolled content. */
  offset: number
  size: number
}

/** The measured Viewport and slides, in DOM order. */
export interface CarouselLayout {
  /** The Viewport's client size on the axis. */
  clientSize: number
  /** The Viewport's scroll size on the axis. */
  scrollSize: number
  slides: readonly CarouselSlideRect[]
}

export interface CarouselPage {
  /** 0-based. */
  index: number
  /** The first slide of the page. */
  start: number
  /** The last slide of the page, inclusive. */
  end: number
  /** The scroll offset that shows the page; 0 before the slides are measured. */
  position: number
}

export interface CarouselSnapLayout {
  /** Whether the slides were measured; before that there is one page per slide (or per N). */
  measured: boolean
  maxScroll: number
  pages: CarouselPage[]
  /** The scroll offset that aligns each slide by `align`, clamped to `0..maxScroll`. */
  snapPositions: number[]
  /** Whether each slide is a snap target (`scroll-snap-align`): all with `'auto'`, one per N. */
  snaps: boolean[]
}

/** The scroll offset that aligns a slide, before clamping. */
export function getCarouselSnapPosition(
  slide: CarouselSlideRect,
  clientSize: number,
  align: CarouselAlign,
) {
  if (align === 'center') {
    return slide.offset + slide.size / 2 - clientSize / 2
  }
  if (align === 'end') {
    return slide.offset + slide.size - clientSize
  }
  return slide.offset
}

/** `slidesPerMove` as a whole number of slides, or `'auto'`. */
export function normalizeCarouselSlidesPerMove(
  slidesPerMove: CarouselSlidesPerMove,
): CarouselSlidesPerMove {
  if (slidesPerMove === 'auto') {
    return 'auto'
  }
  return Number.isFinite(slidesPerMove) && slidesPerMove >= 1 ? Math.floor(slidesPerMove) : 1
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function chunk(count: number, size: number) {
  const groups: number[][] = []
  for (let start = 0; start < count; start += size) {
    const group: number[] = []
    for (let index = start; index < Math.min(start + size, count); index += 1) {
      group.push(index)
    }
    groups.push(group)
  }
  return groups
}

/**
 * Groups by size, as Embla's `slidesToScroll: 'auto'`: a group takes the following slides while
 * the distance from its first slide's start to the slide's end fits the Viewport (at least one).
 */
function groupBySize(layout: CarouselLayout) {
  const { slides, clientSize } = layout
  const groups: number[][] = []
  let group: number[] = []
  for (let index = 0; index < slides.length; index += 1) {
    if (group.length > 0) {
      const first = slides[group[0]]
      const slide = slides[index]
      if (slide.offset + slide.size - first.offset > clientSize + SCROLL_EDGE_TOLERANCE_PX) {
        groups.push(group)
        group = []
      }
    }
    group.push(index)
  }
  if (group.length > 0) {
    groups.push(group)
  }
  return groups
}

/** The slide of a group whose snap shows the group: first for `start`, last for `end`. */
function getUnmeasuredAnchor(group: number[], align: CarouselAlign) {
  if (align === 'start') {
    return group[0]
  }
  if (align === 'end') {
    return group[group.length - 1]
  }
  return group[Math.floor((group.length - 1) / 2)]
}

/**
 * The slide of a group whose clamped snap position is nearest the position that aligns the whole
 * group (the lower index on a tie): the first for `start`, the last for `end`, the middle for
 * `center`. A page is shown at a slide's snap, as a scroll that is not at a snap position re-snaps.
 */
function getMeasuredAnchor(
  group: number[],
  layout: CarouselLayout,
  align: CarouselAlign,
  snapPositions: number[],
  maxScroll: number,
) {
  const first = layout.slides[group[0]]
  const last = layout.slides[group[group.length - 1]]
  const target = clamp(
    getCarouselSnapPosition(
      { offset: first.offset, size: last.offset + last.size - first.offset },
      layout.clientSize,
      align,
    ),
    0,
    maxScroll,
  )
  let anchor = group[0]
  for (const index of group) {
    if (Math.abs(snapPositions[index] - target) < Math.abs(snapPositions[anchor] - target)) {
      anchor = index
    }
  }
  return anchor
}

/**
 * The snap positions and pages. Measured, groups are taken by size (`'auto'`) or N at a time, each
 * shown at its anchor slide's clamped snap position; groups whose positions are within
 * `SCROLL_EDGE_TOLERANCE_PX` of each other merge, so the last slides all scroll to the end. Without
 * a layout (or one whose slide count differs), one page per slide, or per N slides.
 */
export function getCarouselSnapLayout(options: {
  slideCount: number
  layout?: CarouselLayout | null | undefined
  align: CarouselAlign
  slidesPerMove: CarouselSlidesPerMove
}): CarouselSnapLayout {
  const slideCount = toCount(options.slideCount)
  const perMove = normalizeCarouselSlidesPerMove(options.slidesPerMove)
  const { align } = options
  const layout =
    options.layout && options.layout.slides.length === slideCount ? options.layout : null

  if (!layout) {
    const groups = chunk(slideCount, perMove === 'auto' ? 1 : perMove)
    const snaps = Array.from({ length: slideCount }, () => perMove === 'auto')
    for (const group of groups) {
      snaps[getUnmeasuredAnchor(group, align)] = true
    }
    return {
      measured: false,
      maxScroll: 0,
      pages: groups.map((group, index) => ({
        index,
        start: group[0],
        end: group[group.length - 1],
        position: 0,
      })),
      snapPositions: Array.from({ length: slideCount }, () => 0),
      snaps,
    }
  }

  const maxScroll = getMaxScrollOffset(layout.scrollSize, layout.clientSize)
  const snapPositions = layout.slides.map((slide) =>
    clamp(getCarouselSnapPosition(slide, layout.clientSize, align), 0, maxScroll),
  )
  const groups = perMove === 'auto' ? groupBySize(layout) : chunk(slideCount, perMove)
  const snaps = Array.from({ length: slideCount }, () => perMove === 'auto')
  const pages: CarouselPage[] = []
  for (const group of groups) {
    const anchor = getMeasuredAnchor(group, layout, align, snapPositions, maxScroll)
    snaps[anchor] = true
    const position = snapPositions[anchor]
    const end = group[group.length - 1]
    const previous = pages[pages.length - 1]
    if (previous && Math.abs(position - previous.position) <= SCROLL_EDGE_TOLERANCE_PX) {
      previous.end = end
    } else {
      pages.push({ index: pages.length, start: group[0], end, position })
    }
  }
  return { measured: true, maxScroll, pages, snapPositions, snaps }
}

/** The page whose slides include `index`; 0 when there are no pages. */
export function getCarouselPageOfSlide(pages: readonly CarouselPage[], index: number) {
  for (const page of pages) {
    if (index >= page.start && index <= page.end) {
      return page.index
    }
  }
  return 0
}

/** The value to display: an integer from 0 to the last slide (0 with no slides). */
export function clampCarouselValue(value: number, slideCount: number) {
  const index = Number.isFinite(value) ? Math.floor(value) : 0
  return clamp(index, 0, Math.max(toCount(slideCount) - 1, 0))
}

function toCount(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
}

/**
 * The scroll offset that shows a slide: its page's position when it starts the page or is not a
 * snap target, else its own clamped snap position.
 */
export function getCarouselSlidePosition(layout: CarouselSnapLayout, index: number) {
  if (layout.pages.length === 0) {
    return 0
  }
  const page = layout.pages[getCarouselPageOfSlide(layout.pages, index)]
  if (page.start === index || !layout.snaps[index]) {
    return page.position
  }
  return layout.snapPositions[index]
}

/**
 * The slide a settled scroll offset shows. The current `value` stays when its own position is
 * within `SCROLL_EDGE_TOLERANCE_PX` of the offset; else the first slide of a page at the offset
 * (so the end of the range is the last page's first slide); else the snap target whose position is
 * nearest (the lower index on a tie). Before measuring, the current value.
 */
export function getCarouselValueFromScroll(
  layout: CarouselSnapLayout,
  offset: number,
  value?: number | undefined,
) {
  const count = layout.snaps.length
  const current = value == null ? undefined : clampCarouselValue(value, count)
  if (!layout.measured || count === 0) {
    return current ?? 0
  }
  const position = clamp(offset, 0, layout.maxScroll)
  if (
    current !== undefined &&
    Math.abs(getCarouselSlidePosition(layout, current) - position) <= SCROLL_EDGE_TOLERANCE_PX
  ) {
    return current
  }
  for (const page of layout.pages) {
    if (Math.abs(page.position - position) <= SCROLL_EDGE_TOLERANCE_PX) {
      return page.start
    }
  }
  let nearest = -1
  for (let index = 0; index < count; index += 1) {
    if (
      layout.snaps[index] &&
      (nearest === -1 ||
        Math.abs(layout.snapPositions[index] - position) <
          Math.abs(layout.snapPositions[nearest] - position))
    ) {
      nearest = index
    }
  }
  return nearest === -1 ? 0 : nearest
}

// ---------------------------------------------------------------------------------------------
// Visibility
// ---------------------------------------------------------------------------------------------

/**
 * Whether each slide has a visible part at the scroll offset: more than
 * `SCROLL_EDGE_TOLERANCE_PX` of it inside the Viewport.
 */
export function getCarouselSlidesInView(layout: CarouselLayout, offset: number): boolean[] {
  const viewEnd = offset + layout.clientSize
  return layout.slides.map(
    (slide) =>
      Math.min(slide.offset + slide.size, viewEnd) - Math.max(slide.offset, offset) >
      SCROLL_EDGE_TOLERANCE_PX,
  )
}

/**
 * Whether a slide is `inert`: with `offscreenSlides="inert"`, a slide known to have no visible
 * part, unless it holds focus. A slide not measured yet (`inView` unknown) is not.
 */
export function isCarouselSlideInert(options: {
  inView: boolean | undefined
  focused: boolean
  offscreenSlides: CarouselOffscreenSlides
}) {
  return options.offscreenSlides === 'inert' && options.inView === false && !options.focused
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

/**
 * The texts of Carousel. `{index}`, `{count}`, `{start}`, `{end}`, `{page}` and `{pageCount}` are
 * replaced with 1-based numbers where they apply.
 */
export interface CarouselLabels {
  /** The Root's `aria-roledescription`. */
  root: string
  /** A Slide's `aria-roledescription`. */
  slide: string
  /** A Slide's `aria-label`. */
  slideName: string
  /** The `aria-label` of Previous. */
  previous: string
  /** The `aria-label` of Next. */
  next: string
  /** The `aria-label` of AutoplayControl while rotation is stopped. */
  autoplayStart: string
  /** The `aria-label` of AutoplayControl while rotation is on. */
  autoplayStop: string
  /** The `aria-label` of TabList. */
  tabList: string
  /** The `aria-label` of a Tab whose page has one slide. */
  tab: string
  /** The `aria-label` of a Tab whose page has several slides. */
  tabRange: string
  /** The text of Value. */
  value: string
}

export const DEFAULT_CAROUSEL_LABELS: CarouselLabels = {
  root: 'carousel',
  slide: 'slide',
  slideName: '{index} of {count}',
  previous: 'Previous slide',
  next: 'Next slide',
  autoplayStart: 'Start automatic slide show',
  autoplayStop: 'Stop automatic slide show',
  tabList: 'Choose slide to display',
  tab: 'Slide {index}',
  tabRange: 'Slides {start} to {end}',
  value: '{page} of {pageCount}',
}

/** The labels with the application's overrides applied; an `undefined` override is ignored. */
export function getCarouselLabels(labels: Partial<CarouselLabels> | undefined): CarouselLabels {
  const result = { ...DEFAULT_CAROUSEL_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof CarouselLabels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value
      }
    }
  }
  return result
}

/** Replaces each `{name}` of the template; an unknown name stays as written. */
export function formatCarouselLabel(
  template: string,
  values: Record<string, number | string | null | undefined>,
) {
  return formatPaginationLabel(template, values)
}

/** A slide's name, "2 of 5", from its 0-based index. */
export function getCarouselSlideName(labels: CarouselLabels, index: number, slideCount: number) {
  return formatCarouselLabel(labels.slideName, { index: index + 1, count: slideCount })
}

/** A tab's name: "Slide 3" for a page of one slide, "Slides 3 to 4" for several. */
export function getCarouselTabName(labels: CarouselLabels, page: CarouselPage) {
  return page.start === page.end
    ? formatCarouselLabel(labels.tab, { index: page.start + 1 })
    : formatCarouselLabel(labels.tabRange, { start: page.start + 1, end: page.end + 1 })
}

/** The text of Value, "2 of 3" from the 0-based page; empty with no pages. */
export function getCarouselValueText(labels: CarouselLabels, page: number, pageCount: number) {
  if (pageCount === 0) {
    return ''
  }
  return formatCarouselLabel(labels.value, { page: page + 1, pageCount })
}

/** The AutoplayControl's name: what pressing it does. */
export function getCarouselAutoplayControlName(labels: CarouselLabels, rotating: boolean) {
  return rotating ? labels.autoplayStop : labels.autoplayStart
}

// ---------------------------------------------------------------------------------------------
// Model
// ---------------------------------------------------------------------------------------------

export interface CarouselInput {
  /** The value the application or the state holds, before clamping. */
  value: number
  slideCount: number
  layout?: CarouselLayout | null | undefined
  align: CarouselAlign
  slidesPerMove: CarouselSlidesPerMove
  loop: boolean
  labels?: Partial<CarouselLabels> | undefined
}

export interface CarouselModel extends CarouselSnapLayout {
  /** The current slide, clamped. */
  value: number
  /** Whether the given value was not a slide's index and is shown clamped (reason `missing`). */
  adjusted: boolean
  slideCount: number
  /** The page of the current slide, 0-based (0 with no pages). */
  page: number
  pageCount: number
  loop: boolean
  labels: CarouselLabels
}

export function getCarouselModel(input: CarouselInput): CarouselModel {
  const slideCount = toCount(input.slideCount)
  const value = clampCarouselValue(input.value, slideCount)
  const snapLayout = getCarouselSnapLayout({
    slideCount,
    layout: input.layout,
    align: input.align,
    slidesPerMove: input.slidesPerMove,
  })
  return {
    ...snapLayout,
    value,
    adjusted: value !== input.value,
    slideCount,
    page: getCarouselPageOfSlide(snapLayout.pages, value),
    pageCount: snapLayout.pages.length,
    loop: input.loop,
    labels: getCarouselLabels(input.labels),
  }
}

export type CarouselControl = 'previous' | 'next'

export const CAROUSEL_CONTROL_REASONS = {
  previous: REASONS.previousPress,
  next: REASONS.nextPress,
} as const

/** What a target is computed from: the snap layout, the current slide and page, and `loop`. */
export type CarouselTargetModel = CarouselSnapLayout &
  Pick<CarouselModel, 'value' | 'page' | 'loop'>

export interface CarouselTarget {
  disabled: boolean
  /** The page the control goes to; the current page when disabled. */
  page: number
  /** The slide the control selects: the page's first slide. */
  value: number
  /** The scroll offset of the target. */
  position: number
}

/**
 * Where Previous and Next go. Next: the next page, from the last to the first with `loop`.
 * Previous: the current page's start when the current slide is past it, else the page before,
 * from the first to the last with `loop`. Without `loop` they are disabled at the ends; both are
 * disabled with fewer than two pages.
 */
export function getCarouselControlState(
  control: CarouselControl,
  model: CarouselTargetModel,
): CarouselTarget {
  const { pages, page } = model
  const count = pages.length
  const stay: CarouselTarget = {
    disabled: true,
    page,
    value: model.value,
    position: count === 0 ? 0 : getCarouselSlidePosition(model, model.value),
  }
  if (count < 2) {
    return stay
  }
  let target: number
  if (control === 'next') {
    target = page + 1
  } else {
    const current = pages[page]
    const behind = model.measured
      ? getCarouselSlidePosition(model, model.value) > current.position + SCROLL_EDGE_TOLERANCE_PX
      : model.value > current.start
    target = behind ? page : page - 1
  }
  if (target < 0 || target >= count) {
    if (!model.loop) {
      return stay
    }
    target = (target + count) % count
  }
  return {
    disabled: false,
    page: target,
    value: pages[target].start,
    position: pages[target].position,
  }
}

/** The target of a tab, by its 0-based page. */
export function getCarouselPageTarget(
  model: Pick<CarouselModel, 'pages'>,
  page: number,
): CarouselTarget | null {
  const target = model.pages[page]
  if (!target) {
    return null
  }
  return { disabled: false, page, value: target.start, position: target.position }
}

// ---------------------------------------------------------------------------------------------
// Rotation
// ---------------------------------------------------------------------------------------------

/** What a rotation tick does: go to the next page, stop at the end without `loop`, or nothing. */
export type CarouselAutoplayStep =
  | { type: 'advance'; target: CarouselTarget }
  | { type: 'stop' }
  | { type: 'none' }

export function getCarouselAutoplayStep(model: CarouselTargetModel): CarouselAutoplayStep {
  if (model.pages.length < 2) {
    return { type: 'none' }
  }
  const target = getCarouselControlState('next', model)
  return target.disabled ? { type: 'stop' } : { type: 'advance', target }
}

export interface CarouselRotationState {
  /** Whether rotation is on (`playing`). */
  playing: boolean
  /** The pointer is over the Root. */
  hovered: boolean
  /** The document is hidden. */
  hidden: boolean
  /** A drag or a user scroll is in progress. */
  dragging: boolean
  /**
   * Rotation was started by AutoplayControl, so hover no longer holds it and keyboard focus no
   * longer stops it.
   */
  userStarted: boolean
}

export type CarouselRotationEvent =
  | { type: 'hover-start' }
  | { type: 'hover-end' }
  | { type: 'page-hidden' }
  | { type: 'page-visible' }
  | { type: 'drag-start' }
  | { type: 'drag-end' }
  | { type: 'focus-visible-in' }
  | { type: 'control-press' }
  | { type: 'reduced-motion' }
  | { type: 'reached-end' }
  | {
      type: 'user-navigation'
      reason:
        | typeof REASONS.previousPress
        | typeof REASONS.nextPress
        | typeof REASONS.itemPress
        | typeof REASONS.keyboard
        | typeof REASONS.scroll
        | typeof REASONS.drag
    }
  | { type: 'play' }
  | { type: 'stop' }
  | { type: 'sync'; playing: boolean }

export interface CarouselRotationResult {
  state: CarouselRotationState
  /** The `onPlayingChange` call the event asks for, or `null`. */
  change: { playing: boolean; reason: CarouselPlayingChangeReason } | null
}

export function getInitialCarouselRotationState(playing: boolean): CarouselRotationState {
  return { playing, hovered: false, hidden: false, dragging: false, userStarted: false }
}

function setPlaying(
  state: CarouselRotationState,
  playing: boolean,
  reason: CarouselPlayingChangeReason,
  userStarted = false,
): CarouselRotationResult {
  if (state.playing === playing) {
    return { state, change: null }
  }
  return { state: { ...state, playing, userStarted }, change: { playing, reason } }
}

/**
 * The rotation rules. Holds (hover, a hidden page, a drag) freeze the timer without changing
 * `playing`; keyboard focus entering the Root stops rotation (`focus-in`) unless AutoplayControl
 * started it; any user navigation stops it with its own reason; AutoplayControl toggles it
 * (`autoplay-press`); reduced motion stops it at start (`initial`); reaching the end without
 * `loop` stops it (`autoplay`); `play` and `stop` are `actionsRef`'s (`imperative-action`); `sync`
 * takes a controlled `playing`.
 */
export function reduceCarouselRotation(
  state: CarouselRotationState,
  event: CarouselRotationEvent,
): CarouselRotationResult {
  switch (event.type) {
    case 'hover-start':
      return { state: { ...state, hovered: true }, change: null }
    case 'hover-end':
      return { state: { ...state, hovered: false }, change: null }
    case 'page-hidden':
      return { state: { ...state, hidden: true }, change: null }
    case 'page-visible':
      return { state: { ...state, hidden: false }, change: null }
    case 'drag-start':
      return { state: { ...state, dragging: true }, change: null }
    case 'drag-end':
      return { state: { ...state, dragging: false }, change: null }
    case 'focus-visible-in':
      return state.userStarted ? { state, change: null } : setPlaying(state, false, REASONS.focusIn)
    case 'control-press':
      return setPlaying(state, !state.playing, REASONS.autoplayPress, !state.playing)
    case 'reduced-motion':
      return setPlaying(state, false, REASONS.initial)
    case 'reached-end':
      return setPlaying(state, false, REASONS.autoplay)
    case 'user-navigation':
      return setPlaying(state, false, event.reason)
    case 'play':
      return setPlaying(state, true, REASONS.imperativeAction)
    case 'stop':
      return setPlaying(state, false, REASONS.imperativeAction)
    case 'sync':
      return state.playing === event.playing
        ? { state, change: null }
        : {
            state: { ...state, playing: event.playing, userStarted: false },
            change: null,
          }
    default:
      return { state, change: null }
  }
}

export interface CarouselRotationStatus {
  /** Whether the interval timer runs. */
  rotating: boolean
  /** Rotation is on but held (`data-paused`). */
  paused: boolean
  /** The Viewport's `aria-live`: `off` while the timer runs, `polite` otherwise. */
  ariaLive: 'off' | 'polite'
}

/**
 * Whether the timer runs: `autoplay` on, `playing`, and no hold; hover does not hold rotation that
 * AutoplayControl started.
 */
export function getCarouselRotationStatus(
  state: CarouselRotationState,
  autoplay: boolean,
): CarouselRotationStatus {
  const on = autoplay && state.playing
  const held = state.hidden || state.dragging || (state.hovered && !state.userStarted)
  const rotating = on && !held
  return { rotating, paused: on && held, ariaLive: rotating ? 'off' : 'polite' }
}

// ---------------------------------------------------------------------------------------------
// TabList
// ---------------------------------------------------------------------------------------------

/**
 * The tab an arrow, Home or End key moves to (and selects with `activateOnFocus`), or `null`:
 * Right and Left when horizontal (mirrored in RTL), Down and Up when vertical, wrapping with
 * `loopFocus`; disabled tabs are skipped.
 */
export function getCarouselTabKeyDownIndex(options: {
  key: string
  index: number
  count: number
  orientation: CarouselOrientation
  rtl: boolean
  loopFocus: boolean
  disabled?: readonly boolean[] | undefined
}): number | null {
  const { key, count, orientation, rtl } = options
  const isDisabled = (index: number) => options.disabled?.[index] === true
  let direction: number
  let from = options.index
  if (key === 'Home') {
    direction = 1
    from = -1
  } else if (key === 'End') {
    direction = -1
    from = count
  } else if (orientation === 'vertical') {
    if (key === 'ArrowDown') {
      direction = 1
    } else if (key === 'ArrowUp') {
      direction = -1
    } else {
      return null
    }
  } else if (key === (rtl ? 'ArrowLeft' : 'ArrowRight')) {
    direction = 1
  } else if (key === (rtl ? 'ArrowRight' : 'ArrowLeft')) {
    direction = -1
  } else {
    return null
  }
  let index = from
  for (let step = 0; step < count; step += 1) {
    index += direction
    if (index < 0 || index >= count) {
      if (!options.loopFocus) {
        return null
      }
      index = (index + count) % count
    }
    if (!isDisabled(index)) {
      return index === options.index ? null : index
    }
  }
  return null
}
