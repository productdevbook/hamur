# Log

## Intro

A scrolling view of output that arrives while it is read: build and server logs, terminal output, a chat, a stream from an assistant. It stays at its end while the reader is there, lets go as soon as the reader scrolls away, says on a button how much arrived since, and announces new lines to screen readers in batches. Older lines added above leave the lines in view where they are.

You may not need it. A log that is complete before anyone reads it is a scrolling element with a name and `tabindex="0"`, or a `pre`. A few lines of plain text appended to a box that does not scroll are a `div` with `role="log"`, which the browser announces by itself. Use Log when the box scrolls while lines arrive.

The state is `following`, on at first. Scrolling away from the end by more than `endThreshold` turns it off; scrolling back, the JumpToEnd button, `actionsRef` or the app turns it on. A change of size never turns it off. Writes wait while a pointer is down on the lines, and for a moment after a press inside, so selecting text is not scrolled away and opening something near the end keeps its trigger in place.

While released, the Items added after the last one are counted: JumpToEnd says the number and `data-count` holds it. Items added above are history and are not counted, dropping the oldest lines counts nothing, and a list with no Item left of the one before is a new log, which is followed again.

A Log can window its lines: put a Virtualizer in the Content with `anchor="end"` and the Viewport as its scroll element, and render each row as an Item, as the [Virtualizer](virtualizer) chat example does. Windowing has a price: find in page, copying across lines and a screen reader reading on only reach the rows that are mounted, and a row added outside them is announced by number, not by text. Render every line while there are few enough, about a thousand.

## Pattern

The WAI-ARIA `log` role on a focusable scroll container, with a polite status region of its own

## Keyboard

| Keys                        | Does                                                           | Part      | Test                                                                             |
| --------------------------- | -------------------------------------------------------------- | --------- | -------------------------------------------------------------------------------- |
| `Tab`, `Shift+Tab`          | Reaches the Viewport, the controls in the Items and the button | Viewport  | `../../ui/src/log/Log.test.tsx` "makes the Viewport a named log with a tab stop" |
| `PageUp`, `Home`, `ArrowUp` | Scrolls up, which releases the end                             | Viewport  | `../../ui/src/log/Log.test.tsx` "is released by the key %s on the Viewport"      |
| `End`, `ArrowDown`          | Back at the end, the log follows again                         | Viewport  | `../../ui/src/log/Log.test.tsx` "follows again on a scroll back to the end"      |
| `Enter`, `Space`            | Jumps to the end, follows it and moves focus to the Viewport   | JumpToEnd | `../../ui/src/log/Log.test.tsx` "works from the keyboard with %j"                |

The scrolling keys are the browser's own. Items are not walked with the arrow keys.

## Accessibility

| Part      | Sets                                                                        | So that                                                                      |
| --------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Viewport  | `role="log"`, `tabindex="0"`, `aria-live="off"` unless `announce` is native | the scroller is named, reachable by keyboard and does not speak every change |
| Item      | `aria-busy="true"` while `pending`                                          | a line still being written is known as unfinished                            |
| JumpToEnd | a `button` whose text is its name, there only while released                | what arrived is said without moving the reader                               |
| Status    | `aria-live="polite"`, visually hidden, no role                              | only the new lines are read, without interrupting                            |

- Name the Viewport with `aria-label` or `aria-labelledby`. Render Status as the last child of Root, and do not put a Log inside another live region, which may speak it all again.
- With `announce` at its default, text, the Items of one `announceDelay` are written together, and above `announceLimit` only their number. Use count for build output, off where the lines are noise, and native only for plain appended text: the browser then speaks older lines and windowed rows too.
- A `pending` Item is announced once, when it is done. Pass `announce={false}` for the reader's own message. Text that should stay silent inside an Item, such as a time, takes the data-log-ignore attribute. The first render and older lines are never announced.
- Following can be stopped by scrolling, and it stays stopped (WCAG 2.2.2). A visible pause button is `following={false}`, as in the first example.
- A button that floats over the Viewport must not cover a focused line: give the Viewport a `scroll-padding-bottom` of the button's height (WCAG 2.4.11).
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the Viewport and the batches has not been tested by hand.

## Focus order

1. Nothing takes focus on mount, and new lines, removed lines and older lines never move it.
2. The Viewport is a tab stop, followed by the controls in the Items and then by JumpToEnd while it is there.
3. JumpToEnd goes away when it has done its work, so focus moves to the Viewport.

## Or something else

| Component                         | Pick it when                                                  |
| --------------------------------- | ------------------------------------------------------------- |
| [InfiniteScroll](infinite-scroll) | the reader moves through a feed and more loads as they go     |
| [Virtualizer](virtualizer)        | a long list is there already and only the windowing is needed |
| [LiveAnnouncer](live-announcer)   | one message has to be heard and there is nothing to scroll    |
| [ScrollArea](scroll-area)         | the Viewport only needs its own scrollbars                    |

## Examples

| Example  | How                                                                                                                                                               |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`   | A build log with `announce="count"` and its own words for the number, a button that adds lines and one that pauses through a controlled `following`.              |
| `chat`   | A conversation that sits at the bottom while short, a reply that streams in as a `pending` Item, sending that jumps to the end, and earlier messages added above. |
| `search` | Line numbers from a CSS counter and matches marked with the CSS Custom Highlight API; find in page works as it does anywhere and releases the end.                |
| `groups` | Two Collapsible groups that stay findable while closed; lines added to the last group are counted even while it is closed.                                        |

## Animation

Log animates nothing and writes its scroll positions at once, also under a smooth `scroll-behavior`, so it keeps up with a fast stream. A short log sits at the bottom with CSS, and a long one that renders every line can skip the drawing of those out of view.

```css
.Viewport {
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  overscroll-behavior: contain;
  scroll-padding-bottom: 3rem;
}
.Content {
  margin-top: auto;
}
.Item {
  content-visibility: auto;
  contain-intrinsic-height: auto 1.5rem;
}
```

JumpToEnd is mounted only while released. To fade it, keep it in the DOM with `keepMounted`: it is `inert` while the log follows.

```css
.JumpToEnd[inert] {
  opacity: 0;
}
@media (prefers-reduced-motion: no-preference) {
  .JumpToEnd {
    transition: opacity 0.15s;
  }
}
```
