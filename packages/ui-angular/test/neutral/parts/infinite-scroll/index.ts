import {
  InfiniteScrollArticle,
  InfiniteScrollEnd,
  InfiniteScrollError,
  InfiniteScrollFeed,
  InfiniteScrollLoading,
  InfiniteScrollRoot,
  InfiniteScrollSentinel,
  InfiniteScrollTrigger,
} from '../../../../src/infinite-scroll'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string) =>
  ({ kind: 'part', directive, tag, outputs: {} }) satisfies PartDef

export const InfiniteScroll = {
  Root: part(InfiniteScrollRoot, 'div'),
  Feed: part(InfiniteScrollFeed, 'div'),
  Article: part(InfiniteScrollArticle, 'article'),
  Sentinel: part(InfiniteScrollSentinel, 'div'),
  Trigger: part(InfiniteScrollTrigger, 'button'),
  Loading: part(InfiniteScrollLoading, 'div'),
  Error: part(InfiniteScrollError, 'div'),
  End: part(InfiniteScrollEnd, 'div'),
}
