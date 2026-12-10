import { inject, onMounted, onUpdated, provide, useId } from 'vue'
import type { InjectionKey, VNode } from 'vue'
import type {
  InfiniteScrollActions,
  InfiniteScrollArticleState as CoreInfiniteScrollArticleState,
  InfiniteScrollFeedState as CoreInfiniteScrollFeedState,
  InfiniteScrollLabels,
  InfiniteScrollLoadDetails,
  InfiniteScrollLoadReason,
  InfiniteScrollRootState as CoreInfiniteScrollRootState,
  InfiniteScrollSentinelState as CoreInfiniteScrollSentinelState,
  InfiniteScrollSide,
  InfiniteScrollStatePartState as CoreInfiniteScrollStatePartState,
  InfiniteScrollTriggerState as CoreInfiniteScrollTriggerState,
} from '@hamur/ui-core'
import { infiniteScrollPrimitive, infiniteScrollTags } from '@hamur/ui-dom/infinite-scroll'
import type { InfiniteScrollApi } from '@hamur/ui-dom/infinite-scroll'
import { withProps } from '../listbox/lives'
import { createParts, usePart, useSelect } from '../primitive'
import type { PartLife, Parts, RootCapability } from '../primitive'
import { isHydrating } from '../server'

export type InfiniteScrollRootLoadEventReason = InfiniteScrollLoadReason
export type InfiniteScrollRootLoadEventDetails = InfiniteScrollLoadDetails
export type InfiniteScrollRootActions = InfiniteScrollActions
export type InfiniteScrollRootLabels = InfiniteScrollLabels

export interface InfiniteScrollRootState extends CoreInfiniteScrollRootState {}
export interface InfiniteScrollFeedState extends CoreInfiniteScrollFeedState {}
export interface InfiniteScrollArticleState extends CoreInfiniteScrollArticleState {}
export interface InfiniteScrollSentinelState extends CoreInfiniteScrollSentinelState {}
export interface InfiniteScrollTriggerState extends CoreInfiniteScrollTriggerState {}
export interface InfiniteScrollLoadingState extends CoreInfiniteScrollStatePartState {}
export interface InfiniteScrollErrorState extends CoreInfiniteScrollStatePartState {}
export interface InfiniteScrollEndState extends CoreInfiniteScrollStatePartState {}

export const InfiniteScrollRootDataAttributes = {
  /** Present while either side loads. */
  loading: 'data-loading',
  /** Present when no item is loaded and no side loads. */
  empty: 'data-empty',
  /** Present when the infinite scroll is disabled. */
  disabled: 'data-disabled',
} as const

export const InfiniteScrollFeedDataAttributes = {
  /** Present while either side loads. */
  loading: 'data-loading',
} as const

export const InfiniteScrollArticleDataAttributes = {
  /** The article's 0-based place among the loaded items. */
  index: 'data-index',
} as const

export const InfiniteScrollSentinelDataAttributes = {
  /** The side the sentinel loads. */
  side: 'data-side',
  /** The side's status. */
  status: 'data-status',
  /** Present while the side does not load automatically: manual mode, or after `maxAutoLoads`. */
  paused: 'data-paused',
} as const

export const InfiniteScrollTriggerDataAttributes = {
  /** The side the trigger loads. */
  side: 'data-side',
  /** Present while its side loads. */
  loading: 'data-loading',
  /** Present when the infinite scroll is disabled. */
  disabled: 'data-disabled',
} as const

export const InfiniteScrollLoadingDataAttributes = {
  /** The side whose state the part shows. */
  side: 'data-side',
} as const

export const InfiniteScrollErrorDataAttributes = InfiniteScrollLoadingDataAttributes
export const InfiniteScrollEndDataAttributes = InfiniteScrollLoadingDataAttributes

const SentinelSideKey: InjectionKey<() => InfiniteScrollSide> = Symbol('InfiniteScrollSentinel')

const optionalBoolean = { type: Boolean, default: undefined }

const selectSnapshot = (state: { snapshot: unknown }) => state.snapshot

/**
 * The status region is the Root's last child; the controller runs after every commit of the Root,
 * the parts' first. `loading`, `error`, `loadingStart` and `errorStart` are boolean props that
 * stay `undefined` when omitted: the side then follows the promise `onLoadMore` returns.
 */
const infiniteScrollRoot: RootCapability = {
  props: {
    loading: optionalBoolean,
    error: optionalBoolean,
    loadingStart: optionalBoolean,
    errorStart: optionalBoolean,
  },
  late: true,
  setup(instance, _props, _attrs, expose) {
    const snapshot = useSelect(instance, selectSnapshot)
    const status = usePart(instance, 'status', 'div')
    const afterRender = () => (instance.api as unknown as InfiniteScrollApi).afterRender()
    // Hydration binds the Root in a microtask: the controller runs after it.
    onMounted(() => (isHydrating() ? void Promise.resolve().then(afterRender) : afterRender()))
    onUpdated(afterRender)
    let root: Element | undefined
    expose({
      get $el() {
        return root ?? null
      },
    })
    return {
      attrs(rest) {
        void snapshot.value
        return rest
      },
      element: (element) => void (root = element),
      end: () => [status({}, {})] as VNode[],
      after: () => [],
    }
  },
}

/** A part that has any number of siblings is keyed, as React keys it by `useId`. */
const keyedLife: PartLife = (_instance, props) => {
  const key = useId()
  return { props: withProps(props, { partKey: () => key }) }
}

/** The Sentinel gives the parts inside it its side. */
const sentinelLife: PartLife = (_instance, props) => {
  const key = useId()
  const side = () => (props.side as InfiniteScrollSide | undefined) ?? 'end'
  provide(SentinelSideKey, side)
  return { props: withProps(props, { partKey: () => key, side }) }
}

/** A part of one side (Trigger, Loading, Error, End): its Sentinel's side, else its own. */
const sideLife: PartLife = (_instance, props) => {
  const key = useId()
  const sentinel = inject(SentinelSideKey, undefined)
  return {
    props: withProps(props, {
      partKey: () => key,
      side: () => sentinel?.() ?? props.side,
    }),
  }
}

type InfiniteScrollParts = Parts<typeof infiniteScrollPrimitive, typeof infiniteScrollTags>

const parts: InfiniteScrollParts = createParts(
  infiniteScrollPrimitive,
  infiniteScrollTags,
  infiniteScrollRoot,
  {
    feed: () => ({}),
    article: keyedLife,
    sentinel: sentinelLife,
    trigger: sideLife,
    loading: sideLife,
    error: sideLife,
    end: sideLife,
  },
)

/**
 * Groups an infinite scroll: a stream of content that loads more at its end, and optionally at its
 * start, as the user reaches it. Holds both sides' state and renders the status region after its
 * children.
 * Renders a `<div>` element.
 */
export const InfiniteScrollRoot: InfiniteScrollParts['Root'] = parts.Root

/**
 * The feed of articles: `aria-busy` while a side loads, and the Page Up, Page Down, Control + Home
 * and Control + End keys. Name it with `aria-label` or `aria-labelledby`.
 * Renders a `<div>` element.
 */
export const InfiniteScrollFeed: InfiniteScrollParts['Feed'] = parts.Feed

/**
 * One item of the feed. Holds the feed's single Tab stop when it last held focus. Name it with
 * `aria-labelledby` pointing at its title.
 * Renders an `<article>` element.
 */
export const InfiniteScrollArticle: InfiniteScrollParts['Article'] = parts.Article

/**
 * The edge a side loads from when the user nears it, placed before the Feed (start) or after it
 * (end), and the container of that side's Trigger, Loading, Error and End.
 * Renders a `<div>` element.
 */
export const InfiniteScrollSentinel: InfiniteScrollParts['Sentinel'] = parts.Sentinel

/**
 * A button that loads its side now, and retries after an error. Rendered only while its side has
 * more; `aria-disabled` and still focusable while its side loads.
 * Renders a `<button>` element.
 */
export const InfiniteScrollTrigger: InfiniteScrollParts['Trigger'] = parts.Trigger

/**
 * Renders its children only while its side loads, such as a spinner or skeletons.
 * Renders a `<div>` element.
 */
export const InfiniteScrollLoading: InfiniteScrollParts['Loading'] = parts.Loading

/**
 * Renders its children only while its side's last load failed, such as a message.
 * Renders a `<div>` element.
 */
export const InfiniteScrollError: InfiniteScrollParts['Error'] = parts.Error

/**
 * Renders its children only when its side has no more to load, such as "No more posts", or "No
 * results" for an empty feed.
 * Renders a `<div>` element.
 */
export const InfiniteScrollEnd: InfiniteScrollParts['End'] = parts.End

export const InfiniteScroll: Pick<
  InfiniteScrollParts,
  'Root' | 'Feed' | 'Article' | 'Sentinel' | 'Trigger' | 'Loading' | 'Error' | 'End'
> = {
  Root: InfiniteScrollRoot,
  Feed: InfiniteScrollFeed,
  Article: InfiniteScrollArticle,
  Sentinel: InfiniteScrollSentinel,
  Trigger: InfiniteScrollTrigger,
  Loading: InfiniteScrollLoading,
  Error: InfiniteScrollError,
  End: InfiniteScrollEnd,
}
