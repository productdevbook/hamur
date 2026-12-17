# Infinite Scroll

A feed that loads more articles as the reader nears its end, with a button, a spinner and a message for each state.

## Usage

`InfiniteScroll` takes `hasMore` and an `onLoadMore` that returns a promise (or sets `loading` itself). Inside it, put the scrolling element your page already has, an `InfiniteScrollFeed` of `InfiniteScrollArticle` items (each named by `aria-labelledby` and given its `index`) and an `InfiniteScrollSentinel` after the feed. The Sentinel holds the state parts: `InfiniteScrollTrigger` loads the next page on a press and retries after a failure, `InfiniteScrollLoading` shows while it loads, `InfiniteScrollError` when it failed and `InfiniteScrollEnd` when `hasMore` is false. `mode="manual"` loads only on the Trigger, `threshold` sets how near the end counts, and `side="start"` and `hasMoreStart` load upward. The loading, the keys, the status announcements and the focus handling come from the headless [Infinite Scroll](/docs/infinite-scroll).

## Examples

| Example | Shows                                                                                |
| ------- | ------------------------------------------------------------------------------------ |
| Default | A release feed in a scrolling box that loads eight more notes at the end, 32 in all. |

## Notes

Articles are cards (`bg-card`, `border`, `p-4`) with the focus ring on the one that holds the feed's tab stop (WCAG 2.4.7). The Trigger is [Button](/ui/components/button)'s outline at `sm` and, while its side loads, `aria-disabled` and dimmed but still focusable. Loading carries lucide's spinning ring (still under `prefers-reduced-motion`) and Error lucide's alert circle, each before its text, so neither state is colour alone (WCAG 1.4.1); Error's text is `destructive`, at least 4.5:1 on the page in every preset theme. The Sentinel centers what it holds. This item takes Base UI's component ID as its slug and one name per Base UI part.
