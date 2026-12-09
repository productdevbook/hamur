import {
  InfiniteScrollArticle,
  InfiniteScrollEnd,
  InfiniteScrollError,
  InfiniteScrollFeed,
  InfiniteScrollLoading,
  InfiniteScrollRoot,
  InfiniteScrollSentinel,
  InfiniteScrollTrigger,
} from './parts'

export {
  InfiniteScrollArticle,
  InfiniteScrollEnd,
  InfiniteScrollError,
  InfiniteScrollFeed,
  InfiniteScrollLoading,
  InfiniteScrollRoot,
  InfiniteScrollSentinel,
  InfiniteScrollTrigger,
}
export type {
  InfiniteScrollArticleState,
  InfiniteScrollEndState,
  InfiniteScrollErrorState,
  InfiniteScrollFeedState,
  InfiniteScrollLoadingState,
  InfiniteScrollRootState,
  InfiniteScrollSentinelState,
  InfiniteScrollTriggerState,
} from './parts'
export type * from './types'

/** Every part of the infinite scroll, for `imports: [InfiniteScroll]`. */
export const InfiniteScroll = [
  InfiniteScrollRoot,
  InfiniteScrollFeed,
  InfiniteScrollArticle,
  InfiniteScrollSentinel,
  InfiniteScrollTrigger,
  InfiniteScrollLoading,
  InfiniteScrollError,
  InfiniteScrollEnd,
] as const
