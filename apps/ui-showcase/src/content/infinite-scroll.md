# InfiniteScroll

## Intro

A stream of content that loads more at its end, and optionally at its start, as the reader reaches it. `Root` holds the state of both sides and renders a polite status region after its children; `Feed` is the `role="feed"` element, `Article` is one item of it, and `Sentinel` is the edge a side loads from, with that side's `Trigger`, `Loading`, `Error` and `End` inside it. The component owns no data: the app keeps the items and fetches them.

A feed that loads nothing, a fixed list of posts read as `role="feed"`, is `Root` with `hasMore={false}` around `Feed` and its `Article`s, with no `Sentinel`. The `Feed` is never busy, nothing is announced, `aria-setsize` is the number of `Article`s, `Page Down` and `Page Up` move between them and `Control+End` and `Control+Home` leave the `Feed` when there is something focusable after it or before it.

`onLoadMore` is called when a side should load, with details that name the `side` and carry an abort `signal`. When it returns a promise, the side is loading until the promise settles and a rejection sets its error, so the simple case needs no flags; `loading`, `error`, `loadingStart` and `errorStart` take over when the app passes them. `hasMore` and `hasMoreStart` say whether a side has more. In `mode="auto"` a side loads when its `Sentinel` comes within `threshold` pixels of the scroll box's edge, when focus reaches one of the last three `Article`s, or on Page Down at the last one; in `mode="manual"` only a `Trigger`, that key and `actionsRef` load. `maxAutoLoads` stops the automatic loads of a side after that many, and the `Trigger` takes over.

A side in error never loads by itself: its `Error` renders, the error is announced, and its `Trigger` or `actionsRef.loadMore` tries again. A side with no more renders its `End`, which is announced once when a load ends it. Loading at the start keeps the reading position where it was while the older items are added above. `itemCount` and `totalCount` set `aria-setsize` when the loaded count is not the whole; the Virtualizer goes inside the `Feed` and each of its rows is an `Article`.

## Pattern

[Feed](https://www.w3.org/WAI/ARIA/apg/patterns/feed/) from the Authoring Practices: a list of articles that loads more before focus reaches the edge, with a way to reach what follows the feed

## Keyboard

| Keys                          | Does                                                                                                           | Part | Test                                                                                                                                                                                      |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Page Down`                   | Moves focus to the next `Article`; at the last one, loads the end side (in manual mode, focuses its `Trigger`) | Feed | `../../ui/src/infinite-scroll/InfiniteScroll.test.tsx` "moves focus to the next Article on Page Down from $name and handles the key"                                             |
| `Page Down`                   | At the last `Article` in manual mode, focuses the end `Trigger` without a load                                 | Feed | `../../ui/src/infinite-scroll/InfiniteScroll.test.tsx` "focuses the end Trigger on Page Down at the last Article in manual mode, without a load"                                 |
| `Page Up`                     | Moves focus to the previous `Article`; at the first, the same for the start side                               | Feed | `../../ui/src/infinite-scroll/InfiniteScroll.test.tsx` "focuses the start Trigger on Page Up at the first Article in manual mode"                                                |
| `Control+End`, `Control+Home` | Moves focus to the first focusable element after or before the `Feed`                                          | Feed | `../../ui/src/infinite-scroll/InfiniteScroll.test.tsx` "moves focus to the first tabbable element after the Feed on Control + End and the first one before it on Control + Home" |

## Accessibility

| Part     | Sets                                                                                                 | So that                                                                                              |
| -------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Root     | a `role="status"` region, polite and atomic                                                          | a load that runs long, an error, the new items and the end are each said once, outside the busy feed |
| Feed     | `role="feed"`, `aria-busy="true"` while a side loads, named by `aria-label` or `aria-labelledby`     | assistive technology waits for the new items before it reads on                                      |
| Article  | `aria-posinset` and `aria-setsize`, one Tab stop (`tabindex` 0 on the current one, -1 on the others) | the reader hears "post 11 of 25" and the page has one tab stop in the feed                           |
| Sentinel | `data-side` and `data-status`, no role                                                               | the edge can be styled by what it is doing                                                           |
| Trigger  | a `button` with `aria-disabled` while its side loads                                                 | the keyboard and screen reader path to load, retry or continue; it keeps focus while it loads        |
| Error    | rendered only while its side failed                                                                  | the failure is on the page and in the status region                                                  |
| End      | rendered only when its side has no more                                                              | the reader knows the feed is whole                                                                   |

- Name the `Feed` and give each `Article` an `aria-labelledby` that points at its title (WCAG 4.1.2).
- Keep a way to reach what follows the feed: `Control+End` moves past it, and `maxAutoLoads` or manual mode stops the feed from growing under a reader who is looking for the footer (WCAG 2.4.1, 2.2.2).
- A load never moves focus. After a `Trigger` load, focus moves to the first new `Article`, since the `Trigger` is now above it (WCAG 2.4.3, 3.2.1).
- `labels` overrides the loading, loaded, error and end messages; an empty string silences one.
- Server rendering: the parts, the Articles with their places, the Triggers and the state parts for the flags passed come from the first render; no observer or timer runs on the server.
- Screen readers: how VoiceOver, NVDA and JAWS read the feed, its busy state and the status messages has not been tested by hand.

## Focus order

1. Each `Article` is a tab stop only while it is the current one; `Tab` leaves the `Feed` for the next control, and `Page Down` and `Page Up` move between the `Article`s.
2. A control inside an `Article` keeps its place in the tab order.
3. The `Trigger` comes after the `Feed` (or before it, for the start side) and is reached by `Tab`.
4. When a `Trigger` ends its own side, focus goes to the outermost `Article` instead of falling to the page.

## Or something else

| Component                  | Pick it when                                                         |
| -------------------------- | -------------------------------------------------------------------- |
| [Pagination](pagination)   | the reader should jump to a page and the address should say which    |
| [Virtualizer](virtualizer) | the list is long and loaded already, so only the windowing is needed |
| [DataTable](data-table)    | the rows are records with columns, sorted and filtered               |

## Examples

| Example       | How                                                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `hero`        | A feed of posts that loads ten more each time the reader nears the end.                                                                    |
| `manual`      | `mode="manual"` with a Load more button; the second page fails once and the same button, now Try again, retries.                           |
| `start`       | A conversation opened at its newest message: `hasMoreStart` and a start `Sentinel` load older ones above while the reading position holds. |
| `virtualized` | 10,000 posts loaded 50 at a time with the Virtualizer inside the `Feed`; `totalCount` keeps each place right.                              |
| `end`         | 25 posts in five pages; once the last arrives `End` replaces `Loading` and the end is announced.                                           |

## Animation

```css
.Feed[data-loading] {
  opacity: 0.85;
}
.Sentinel[data-status='loading'] {
  min-height: 48px;
}
.Trigger[data-loading] {
  opacity: 0.5;
}
```

Nothing moves on its own. `Root` and `Feed` have `data-loading` while either side loads, `Root` has `data-empty` before the first item and `data-disabled` when it is disabled, and each `Sentinel` has `data-side`, `data-status` (idle, loading, error or ended) and `data-paused` in manual mode or after `maxAutoLoads`. All of them are gone when the state ends, so a style keyed on them needs no cleanup.
