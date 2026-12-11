import {
  Fragment,
  createTextVNode,
  getCurrentInstance,
  h,
  onMounted,
  onUpdated,
  useId,
  watch,
} from 'vue'
import type { VNode } from 'vue'
import { getCarouselValueText } from '@hamur/ui-core'
import type {
  CarouselChangeEventDetails,
  CarouselChangeReason,
  CarouselLabels,
  CarouselOrientation,
  CarouselPage,
  CarouselPlayingChangeEventDetails,
  CarouselPlayingChangeReason,
} from '@hamur/ui-core'
import { getCarouselPrehydrationScript } from '@hamur/ui-dom'
import {
  carouselPrimitive,
  carouselTags,
  getCarouselPages,
  getCarouselStateModel,
} from '@hamur/ui-dom/carousel'
import type { CarouselApi } from '@hamur/ui-dom/carousel'
import { useDirection } from '../direction'
import { hideLabelling, labelledLife, readLabelling } from '../labelledLife'
import { createParts, useOption } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { usePrehydrationScript } from '../prehydration'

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
export interface CarouselViewportState {
  /** The axis the slides scroll on. */
  orientation: CarouselOrientation
  /** Whether the Viewport is scrolling. */
  scrolling: boolean
  /** Whether a mouse drag is in progress. */
  dragging: boolean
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
export interface CarouselControlState {
  /**
   * Whether the control cannot be used: at the first or the last page without `loop`, with fewer
   * than two pages, or with `disabled`.
   */
  disabled: boolean
}
export type CarouselPreviousState = CarouselControlState
export type CarouselNextState = CarouselControlState
export interface CarouselAutoplayControlState {
  /** Whether rotation is on. */
  playing: boolean
}
export interface CarouselTabListState {
  /** The axis the slides scroll on. */
  orientation: CarouselOrientation
}
export interface CarouselTabListPage {
  /** The page, 0-based. */
  index: number
  /** The first slide of the page. */
  start: number
  /** The last slide of the page. */
  end: number
}
export interface CarouselTabState {
  /** The page of the tab, 0-based. */
  index: number
  /** Whether the tab's page is the current one. */
  active: boolean
  /** Whether the tab should ignore user interaction. */
  disabled: boolean
}
export interface CarouselValueState {
  /** The current slide, 0-based. */
  value: number
  /** The current page, 0-based. */
  page: number
  /** The number of pages. */
  pageCount: number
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

export type CarouselRootLabels = CarouselLabels
export type CarouselRootChangeEventReason = CarouselChangeReason
export type CarouselRootChangeEventDetails = CarouselChangeEventDetails
export type CarouselRootPlayingChangeEventReason = CarouselPlayingChangeReason
export type CarouselRootPlayingChangeEventDetails = CarouselPlayingChangeEventDetails

export const CarouselRootDataAttributes = {
  orientation: 'data-orientation',
  scrolling: 'data-scrolling',
  dragging: 'data-dragging',
  playing: 'data-playing',
  paused: 'data-paused',
  atStart: 'data-at-start',
  atEnd: 'data-at-end',
} as const
export const CarouselViewportDataAttributes = {
  orientation: 'data-orientation',
  scrolling: 'data-scrolling',
  dragging: 'data-dragging',
} as const
export const CarouselSlideDataAttributes = {
  index: 'data-index',
  active: 'data-active',
  inView: 'data-in-view',
  orientation: 'data-orientation',
} as const
export const CarouselPreviousDataAttributes = { disabled: 'data-disabled' } as const
export const CarouselNextDataAttributes = { disabled: 'data-disabled' } as const
export const CarouselAutoplayControlDataAttributes = { playing: 'data-playing' } as const
export const CarouselTabListDataAttributes = { orientation: 'data-orientation' } as const
export const CarouselTabDataAttributes = {
  index: 'data-index',
  active: 'data-active',
  disabled: 'data-disabled',
} as const

const LTR = { rtl: false }
const RTL = { rtl: true }

const selectRotation = (state: { rotation: unknown }) => state.rotation
const selectPlaying = (state: { playing: unknown }) => state.playing

/**
 * The text direction reaches the primitive as its `renderer`; the controller syncs after every
 * commit, after a change of any prop and of the direction, and the Root renders again for what the
 * controller publishes (the model, the rotation, `playing`). The Root binds once mounted: its
 * Slides have registered by then. The author's `aria-label` and `aria-labelledby` are slot props.
 */
const carouselRoot: RootCapability = {
  props: {},
  late: true,
  before() {
    const direction = useDirection()
    return () => ({ renderer: direction.value === 'rtl' ? RTL : LTR })
  },
  setup(instance, props, attrs) {
    const direction = useDirection()
    const model = useOption(instance, getCarouselStateModel)
    const rotation = useOption(instance, selectRotation)
    const playing = useOption(instance, selectPlaying)
    const sync = () => (instance.api as unknown as CarouselApi).sync()
    onMounted(sync)
    onUpdated(sync)
    watch(() => [...Object.values(props), direction.value], sync, { flush: 'post' })
    return {
      attrs(rest) {
        void model.value
        void rotation.value
        void playing.value
        return hideLabelling(rest)
      },
      props: (own) => readLabelling(own, attrs),
      after: () => [],
    }
  },
}

const named = labelledLife()

/** The prehydration script follows the Viewport while the page hydrates; it keeps the Viewport's element. */
const viewportLife: PartLife = (instance, props) => {
  const { value } = instance.state as { value: number }
  const { orientation, align } = instance.options as {
    orientation: CarouselOrientation
    align: 'start' | 'center' | 'end'
  }
  const script = usePrehydrationScript(
    getCarouselPrehydrationScript({ index: value, orientation, align }),
  )
  if (!props.renderBeforeHydration || script() == null) return
  return { after: () => [script()] }
}

/** A Slide's key is a unique string, kept across renders: it is also the Slide's generated id. */
const slideLife: PartLife = (instance, props, attrs, element, expose) => {
  const key = useId()
  const own = named(instance, props, attrs, element, expose)!
  return {
    attrs: own.attrs,
    props: new Proxy(own.props!, {
      get: (target, name, receiver) =>
        name === 'partKey' ? key : Reflect.get(target, name, receiver),
    }),
  }
}

/** A control, the AutoplayControl or a Tab is named by its children when it has some. */
const controlLife: PartLife = (instance, props, attrs, element, expose) => {
  const own = named(instance, props, attrs, element, expose)!
  let hasChildren = false
  return {
    attrs: own.attrs,
    props: new Proxy(own.props!, {
      get: (target, name, receiver) =>
        name === 'hasChildren' ? hasChildren : Reflect.get(target, name, receiver),
    }),
    children: (slot) => {
      hasChildren = slot != null
      return slot
    },
  }
}

type PageSlot = (page: { index: number; start: number; end: number }, index: number) => VNode[]

/**
 * A default slot that takes arguments (or the `tab` slot) renders once per page, keyed by its
 * index; a template compiles every slot through `withCtx`, whose wrapper declares no parameters,
 * so the arity is read from the function the parent passed.
 */
interface CarouselTabListSlots {
  default?: (slot: { state: CarouselTabListState }) => VNode[]
  /** Rendered once per page. */
  tab?: (page: CarouselTabListPage, index: number) => VNode[]
}

const tabListLife: PartLife<{}, CarouselTabListSlots> = (instance, props, attrs, element, expose) => {
  const own = named(instance, props, attrs, element, expose)!
  const vm = getCurrentInstance()
  const pages = useOption(instance, getCarouselPages)
  return {
    ...own,
    children: (slot) => {
      const raw = vm?.vnode.children as { default?: (...args: unknown[]) => unknown } | null
      const rawSlot = raw && typeof raw === 'object' ? raw.default : undefined
      const perPage = (vm?.slots.tab ??
        (typeof rawSlot === 'function' && rawSlot.length > 0 ? slot : null)) as PageSlot | null
      if (!perPage) return slot
      const entries = pages.value as readonly CarouselPage[]
      return () =>
        entries.map((page) =>
          h(
            Fragment,
            { key: page.index },
            perPage({ index: page.index, start: page.start, end: page.end }, page.index),
          ),
        )
    },
  }
}

/** The current page as text, or what the default slot makes of `{ value, page, pageCount }`. */
const valueLife: PartLife = (instance) => {
  const model = useOption(instance, getCarouselStateModel)
  return {
    children:
      (slot) =>
      ({ state }) => {
        if (slot) return (slot as (slot: object) => VNode[])({ ...state, state })
        const { labels, page, pageCount } = model.value
        return [createTextVNode(getCarouselValueText(labels, page, pageCount))]
      },
  }
}

const parts = createParts(carouselPrimitive, carouselTags, carouselRoot, {
  viewport: viewportLife,
  slide: slideLife,
  previous: controlLife,
  next: controlLife,
  autoplayControl: controlLife,
  tabList: tabListLife,
  tab: controlLife,
  value: valueLife,
})

/**
 * Groups all parts of the carousel: a region with the role description "carousel".
 * Renders a `<div>` element.
 */
export const CarouselRoot = parts.Root

/**
 * The scroll container that holds the slides, and the carousel's live region.
 * Renders a `<div>` element.
 */
export const CarouselViewport = parts.Viewport

/**
 * A slide: a group named "N of M", or a tab panel when the carousel has a TabList. Its index is
 * its position among the slides.
 * Renders a `<div>` element.
 */
export const CarouselSlide = parts.Slide

/**
 * Goes to the previous page, or to the start of the current one when a scroll rested past it. It
 * is `aria-disabled`, not `disabled`, on the first page without `loop`, so it keeps focus.
 * Renders a `<button>` element.
 */
export const CarouselPrevious = parts.Previous

/**
 * Goes to the next page. It is `aria-disabled`, not `disabled`, on the last page without `loop`,
 * so it keeps focus.
 * Renders a `<button>` element.
 */
export const CarouselNext = parts.Next

/**
 * Starts and stops the rotation; named by what pressing it does. Not rendered without `autoplay`
 * on the Root.
 * Renders a `<button>` element.
 */
export const CarouselAutoplayControl = parts.AutoplayControl

/**
 * Groups the tabs that pick a page, one per page, as one Tab stop: the arrow keys move focus and,
 * with `activateOnFocus`, select the page.
 * Renders a `<div>` element.
 */
export const CarouselTabList = parts.TabList

/**
 * Selects a page and scrolls to it; selected while its page is the current one.
 * Renders a `<button>` element.
 */
export const CarouselTab = parts.Tab

/**
 * The current page as text, "2 of 5". Plain text, not a live region: the Viewport is.
 * Renders a `<span>` element.
 */
export const CarouselValue = parts.Value

export const Carousel = {
  Root: CarouselRoot,
  Viewport: CarouselViewport,
  Slide: CarouselSlide,
  Previous: CarouselPrevious,
  Next: CarouselNext,
  AutoplayControl: CarouselAutoplayControl,
  TabList: CarouselTabList,
  Tab: CarouselTab,
  Value: CarouselValue,
}
