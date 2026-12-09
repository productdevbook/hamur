import type {
  CarouselAlign,
  CarouselChangeEventDetails,
  CarouselChangeReason,
  CarouselLabels,
  CarouselOffscreenSlides,
  CarouselOrientation,
  CarouselPlayingChangeEventDetails,
  CarouselPlayingChangeReason,
  CarouselSlidesPerMove,
} from '@hamur/ui-core'
import type { CarouselScrollBehavior, CarouselSnapType } from '@hamur/ui-dom'
import type { Snippet } from 'svelte'
import type { PartProps } from '../internals/primitive.svelte'

export type CarouselRootChangeEventReason = CarouselChangeReason
export type CarouselRootChangeEventDetails = CarouselChangeEventDetails
export type CarouselRootPlayingChangeEventReason = CarouselPlayingChangeReason
export type CarouselRootPlayingChangeEventDetails = CarouselPlayingChangeEventDetails
export type CarouselRootLabels = CarouselLabels

export interface CarouselRootState {
  /** The axis the slides scroll on. */
  orientation: CarouselOrientation
  /** Whether the Viewport is scrolling. */
  scrolling: boolean
  /** Whether a mouse drag is in progress. */
  dragging: boolean
  /** Whether rotation is on. */
  playing: boolean
  /** Whether rotation is on but held: by hover, a hidden page or a drag. */
  paused: boolean
  /** Whether the Viewport shows the start of its range. */
  atStart: boolean
  /** Whether the Viewport shows the end of its range. */
  atEnd: boolean
}

export interface CarouselRootActions {
  /** Selects the slide and scrolls to it, reason `imperative-action`. */
  scrollTo(index: number): void
  /** Goes to the next page, as Next. */
  next(): void
  /** Goes to the previous page, as Previous. */
  previous(): void
  /** Starts rotation. */
  play(): void
  /** Stops rotation. */
  stop(): void
}

export interface CarouselRootProps extends PartProps<CarouselRootState> {
  /** The index of the current slide, 0-based. Use when controlled. */
  value?: number | undefined
  /**
   * The index of the slide shown when the component is initially rendered. Use when uncontrolled.
   * @default 0
   */
  defaultValue?: number | undefined
  /**
   * Event handler called when the current slide changes. `eventDetails` has the `page` of the new
   * value, 0-based, and the `pageCount`.
   */
  onValueChange?:
    | ((value: number, eventDetails: CarouselRootChangeEventDetails) => void)
    | undefined
  /** Event handler called when the scroll that brought the value has settled. */
  onValueChangeComplete?: ((value: number) => void) | undefined
  /**
   * The axis the slides scroll on.
   * @default 'horizontal'
   */
  orientation?: CarouselOrientation | undefined
  /**
   * Where a slide snaps in the Viewport.
   * @default 'start'
   */
  align?: CarouselAlign | undefined
  /**
   * How far Previous and Next move: `'auto'` by a page (the slides in view), or a number of
   * slides, which also makes only every Nth slide a snap position.
   * @default 'auto'
   */
  slidesPerMove?: CarouselSlidesPerMove | undefined
  /**
   * The CSS scroll snap strictness.
   * @default 'mandatory'
   */
  snapType?: CarouselSnapType | undefined
  /**
   * Whether Previous on the first page goes to the last page and Next on the last to the first.
   * @default false
   */
  loop?: boolean | undefined
  /**
   * Whether the slides rotate automatically.
   * @default false
   */
  autoplay?: boolean | undefined
  /**
   * The time each page is shown while rotating, in milliseconds.
   * @default 5000
   */
  autoplayInterval?: number | undefined
  /** Whether rotation runs. Use when controlled. */
  playing?: boolean | undefined
  /**
   * Whether rotation runs when the component is initially rendered, with `autoplay`. Under
   * `prefers-reduced-motion: reduce` it starts stopped. Use when uncontrolled.
   * @default true
   */
  defaultPlaying?: boolean | undefined
  /** Event handler called when rotation starts or stops. */
  onPlayingChange?:
    | ((playing: boolean, eventDetails: CarouselRootPlayingChangeEventDetails) => void)
    | undefined
  /**
   * Whether a mouse drag scrolls the Viewport. Touch, pen and trackpads scroll it natively.
   * @default false
   */
  mouseDrag?: boolean | undefined
  /**
   * Whether a slide with no part in view is `inert`.
   * @default 'inert'
   */
  offscreenSlides?: CarouselOffscreenSlides | undefined
  /**
   * How the component's own scrolls move: always `'instant'` under
   * `prefers-reduced-motion: reduce`.
   * @default 'smooth'
   */
  scrollBehavior?: CarouselScrollBehavior | undefined
  /**
   * The texts, in English by default. `{index}`, `{count}`, `{start}`, `{end}`, `{page}` and
   * `{pageCount}` are replaced with 1-based numbers.
   */
  labels?: Partial<CarouselLabels> | undefined
  /**
   * A ref to imperative actions: `scrollTo(index)`, `next()`, `previous()`, `play()` and `stop()`.
   */
  actionsRef?: { current: CarouselRootActions | null } | undefined
}

export interface CarouselViewportState {
  /** The axis the slides scroll on. */
  orientation: CarouselOrientation
  /** Whether the Viewport is scrolling. */
  scrolling: boolean
  /** Whether a mouse drag is in progress. */
  dragging: boolean
}

export interface CarouselViewportProps extends PartProps<CarouselViewportState> {
  /**
   * Whether to render an inline script that scrolls to the initial slide before the page
   * hydrates, so server-rendered HTML shows it at once.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}

export interface CarouselSlideState {
  /** The slide's index among the slides, 0-based; -1 before it is registered. */
  index: number
  /** Whether the slide is the current value. */
  active: boolean
  /** Whether part of the slide is in view. */
  inView: boolean
  /** The axis the slides scroll on. */
  orientation: CarouselOrientation
}

export interface CarouselSlideProps extends PartProps<CarouselSlideState> {}

export interface CarouselControlState {
  /**
   * Whether the control cannot be used: at the first or the last page without `loop`, with fewer
   * than two pages, or with `disabled`.
   */
  disabled: boolean
}

export interface CarouselControlProps<State> extends PartProps<State> {
  /**
   * Whether the control should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface CarouselPreviousState extends CarouselControlState {}

export interface CarouselPreviousProps extends CarouselControlProps<CarouselPreviousState> {
  /**
   * Whether the control stays focusable when it is disabled, with `aria-disabled`.
   * When `false`, a disabled button gets the native `disabled` attribute.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export interface CarouselNextState extends CarouselControlState {}

export interface CarouselNextProps extends CarouselControlProps<CarouselNextState> {
  /**
   * Whether the control stays focusable when it is disabled, with `aria-disabled`.
   * When `false`, a disabled button gets the native `disabled` attribute.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export interface CarouselAutoplayControlState {
  /** Whether rotation is on. */
  playing: boolean
}

export interface CarouselAutoplayControlProps extends PartProps<CarouselAutoplayControlState> {
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface CarouselTabListPage {
  /** The page, 0-based. */
  index: number
  /** The first slide of the page. */
  start: number
  /** The last slide of the page. */
  end: number
}

export interface CarouselTabListState {
  /** The axis the slides scroll on. */
  orientation: CarouselOrientation
}

export interface CarouselTabListProps extends Omit<PartProps<CarouselTabListState>, 'children'> {
  /**
   * Whether moving focus with the arrow keys also selects the page.
   * Otherwise, a page is selected with <kbd>Enter</kbd> or <kbd>Space</kbd>.
   * @default true
   */
  activateOnFocus?: boolean | undefined
  /**
   * Whether the arrow keys move focus from the last tab to the first and back.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * The tabs: a snippet of the pages, rendered once, which can render a tab per page with
   * `{#each pages as page (page.index)}`.
   */
  children?: Snippet<[pages: readonly CarouselTabListPage[]]> | undefined
}

export interface CarouselTabState {
  /** The page of the tab, 0-based. */
  index: number
  /** Whether the tab's page is the current one. */
  active: boolean
  /** Whether the tab should ignore user interaction. */
  disabled: boolean
}

export interface CarouselTabProps extends PartProps<CarouselTabState> {
  /** The page the tab selects, 0-based. */
  page: number
  /**
   * Whether the tab should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface CarouselValueState {
  /** The current slide, 0-based. */
  value: number
  /** The current page, 0-based. */
  page: number
  /** The number of pages. */
  pageCount: number
}

export interface CarouselValueProps extends Omit<PartProps<Record<string, never>>, 'children'> {
  /** The text, or a snippet of the current slide, the current page and the page count. */
  children?: Snippet<[state: CarouselValueState]> | undefined
}
