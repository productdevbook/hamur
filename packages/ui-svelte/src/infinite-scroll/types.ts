import type {
  InfiniteScrollActions,
  InfiniteScrollArticleState as CoreInfiniteScrollArticleState,
  InfiniteScrollFeedState as CoreInfiniteScrollFeedState,
  InfiniteScrollLabels,
  InfiniteScrollLoadDetails,
  InfiniteScrollLoadReason,
  InfiniteScrollMode,
  InfiniteScrollOrientation,
  InfiniteScrollRootState as CoreInfiniteScrollRootState,
  InfiniteScrollSentinelState as CoreInfiniteScrollSentinelState,
  InfiniteScrollSide,
  InfiniteScrollStatePartState as CoreInfiniteScrollStatePartState,
  InfiniteScrollTriggerState as CoreInfiniteScrollTriggerState,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export interface InfiniteScrollRootState extends CoreInfiniteScrollRootState {}

export type InfiniteScrollRootLoadEventReason = InfiniteScrollLoadReason
export type InfiniteScrollRootLoadEventDetails = InfiniteScrollLoadDetails
export type InfiniteScrollRootActions = InfiniteScrollActions
export type InfiniteScrollRootLabels = InfiniteScrollLabels

export interface InfiniteScrollRootProps extends PartProps<InfiniteScrollRootState> {
  /**
   * Called when a side should load more. `eventDetails.side` names the side and
   * `eventDetails.signal` aborts on `reset()` and on unmount. A returned promise keeps the side
   * loading until it settles, and a rejection sets its error, unless `loading` or `error` is
   * passed.
   */
  onLoadMore?:
    | ((eventDetails: InfiniteScrollRootLoadEventDetails) => void | Promise<unknown>)
    | undefined
  /**
   * Whether the end side has more to load.
   * @default true
   */
  hasMore?: boolean | undefined
  /** Whether the end side is loading. Derived from the promise `onLoadMore` returns when omitted. */
  loading?: boolean | undefined
  /** Whether the end side's last load failed. Derived from the promise's rejection when omitted. */
  error?: boolean | undefined
  /**
   * Whether the start side has more to load.
   * @default false
   */
  hasMoreStart?: boolean | undefined
  /** Whether the start side is loading. Derived from the promise `onLoadMore` returns when omitted. */
  loadingStart?: boolean | undefined
  /** Whether the start side's last load failed. Derived from the promise's rejection when omitted. */
  errorStart?: boolean | undefined
  /**
   * Whether a side loads when the user nears it (`auto`) or only from a Trigger (`manual`).
   * @default 'auto'
   */
  mode?: InfiniteScrollMode | undefined
  /**
   * How close, in px, a Sentinel comes to the scroller's visible edge before its side loads.
   * @default 300
   */
  threshold?: number | undefined
  /**
   * The automatic loads per side, since mount or `reset()`, after which the side loads only from
   * its Trigger.
   * @default Infinity
   */
  maxAutoLoads?: number | undefined
  /**
   * The number of loaded items. Defaults to the number of mounted Articles; required with a
   * Virtualizer.
   */
  itemCount?: number | undefined
  /** The number of items there are in all, written as `aria-setsize`; `-1` when unknown. */
  totalCount?: number | undefined
  /**
   * The axis the content scrolls along.
   * @default 'vertical'
   */
  orientation?: InfiniteScrollOrientation | undefined
  /**
   * Whether no load starts.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The texts of the status messages. `{count}` is filled in; an empty string turns one off.
   */
  labels?: Partial<InfiniteScrollRootLabels> | undefined
  /** A ref to imperative actions: `loadMore(side)` and `reset()`. */
  actionsRef?: { current: InfiniteScrollRootActions | null } | undefined
}

export interface InfiniteScrollFeedState extends CoreInfiniteScrollFeedState {}

export interface InfiniteScrollFeedProps extends PartProps<InfiniteScrollFeedState> {}

export interface InfiniteScrollArticleState extends CoreInfiniteScrollArticleState {}

export interface InfiniteScrollArticleProps extends PartProps<InfiniteScrollArticleState> {
  /** The article's 0-based place among the loaded items. */
  index?: number | undefined
}

export interface InfiniteScrollSentinelState extends CoreInfiniteScrollSentinelState {}

export interface InfiniteScrollSentinelProps extends PartProps<InfiniteScrollSentinelState> {
  /**
   * The side this sentinel loads.
   * @default 'end'
   */
  side?: InfiniteScrollSide | undefined
}

export interface InfiniteScrollTriggerState extends CoreInfiniteScrollTriggerState {}

export interface InfiniteScrollTriggerProps extends PartProps<InfiniteScrollTriggerState> {
  /**
   * The side this trigger loads. Inside a Sentinel, that Sentinel's.
   * @default 'end'
   */
  side?: InfiniteScrollSide | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
  /**
   * Whether the trigger stays focusable while its side loads or the Root is disabled.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export interface InfiniteScrollLoadingState extends CoreInfiniteScrollStatePartState {}

export interface InfiniteScrollLoadingProps extends PartProps<InfiniteScrollLoadingState> {
  /**
   * The side whose state the part shows. Inside a Sentinel, that Sentinel's.
   * @default 'end'
   */
  side?: InfiniteScrollSide | undefined
}

export interface InfiniteScrollErrorState extends CoreInfiniteScrollStatePartState {}

export interface InfiniteScrollErrorProps extends PartProps<InfiniteScrollErrorState> {
  /**
   * The side whose state the part shows. Inside a Sentinel, that Sentinel's.
   * @default 'end'
   */
  side?: InfiniteScrollSide | undefined
}

export interface InfiniteScrollEndState extends CoreInfiniteScrollStatePartState {}

export interface InfiniteScrollEndProps extends PartProps<InfiniteScrollEndState> {
  /**
   * The side whose state the part shows. Inside a Sentinel, that Sentinel's.
   * @default 'end'
   */
  side?: InfiniteScrollSide | undefined
}
