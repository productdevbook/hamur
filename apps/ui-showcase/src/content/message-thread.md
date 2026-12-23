# Message Thread

## Intro

A conversation: messages by author, grouped, with a heading per day and a marker at the first unread one, replies that are still being written, and alternative replies to step through. It follows its end the way [Log](log) does, announces each new message by its author and text, and opens at the unread position. The messages, the transport and the composer are yours; [PromptInput](prompt-input) is a composer that goes well under it.

You may not need it. A finished conversation that nobody adds to while it is read, such as a comment archive, is a series of `article` elements with a heading each, and needs no script. Lines that have no author are a [Log](log). Posts the reader scrolls through while more load are an [InfiniteScroll](infinite-scroll) feed.

The rows come from `getMessageThreadRows(messages, { getId, getAuthor, getDate, timeZone, unreadId, groupGap })`: one `date` row per day, the `unread` row before the message `unreadId` names, and the messages with their `groupStart` and `groupEnd`. A group ends at another author, another day, the unread row, or more than `groupGap` (five minutes) after the message before. Render each row under its `key`, and keep a message's `id` when a server answers with one of its own, or it counts as new again. `unreadId` is your read position: keep it still while the thread is open.

A new message of the reader's own brings the view back to the end; turn that off with `followOwn={false}`. A `pending` message is announced once, when it is done, and if it takes longer than `announceDelay` its wait is said once: "Grace is replying". Switching a branch counts and announces nothing as new, says which branch is shown, and keeps the pressed button where it was. A conversation that is loaded into an empty thread is announced as little as one that was there from the start.

Older messages are yours to add at the start; the lines in view stay where they are. To load them as the reader arrives, put an InfiniteScroll around the thread, with its start Sentinel in the Viewport and no Feed. A long thread can be windowed by a [Virtualizer](virtualizer) with `anchor="end"`, the Viewport as its scroll element and the row keys as its item keys. Windowing has a price: find in page and a screen reader reading on reach only the mounted rows.

With server rendering, pass `locale` and `timeZone`, and `renderBeforeHydration` on the Viewport to open at the right place before the page is hydrated. "Today" and "Yesterday" appear once it is.



## Pattern

The WAI-ARIA `log` role on a focusable scroll container, an `article` for each message, and a polite status region of its own

## Keyboard

| Keys                   | Does                                                       | Part       | Test                                                                                                                              |
| ---------------------- | ---------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `Tab`, `Shift+Tab`     | Reaches the Viewport, the current message and the controls | Viewport   | `../../ui/src/message-thread/MessageThread.test.tsx` "renders a named log of articles, a heading for the day and a hidden Status" |
| `ArrowUp`, `ArrowDown` | On a message itself, the previous or next message          | Message    | `../../ui/src/message-thread/MessageThread.test.tsx` "moves between the messages with the arrows, Home and End"                   |
| `Home`, `End`          | On a message itself, the first loaded or the last message  | Message    | `../../ui/src/message-thread/MessageThread.test.tsx` "moves to the first and the last message by keys"                            |
| `Enter`, `Space`       | Shows the other reply, or jumps to the end                 | BranchNext | `../../ui/src/message-thread/MessageThread.test.tsx` "steps, stops at the ends and keeps the focus on the button"                 |

In a field or a control inside a message the arrows, `Home` and `End` stay its own, and `PageUp` and `PageDown` always scroll, so a message taller than the view can be read.

## Accessibility

| Part                       | Sets                                                                             | So that                                                          |
| -------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Viewport                   | `role="log"`, `tabindex="0"`, `aria-live="off"`                                  | the scroller is named, reachable by keyboard and quiet by itself |
| Message                    | an `article` named by Author and Time, `aria-busy` while `pending`, one tab stop | each message is a boundary that says who and when                |
| Author                     | hidden from sight only, in a message that continues a group                      | every message still says who wrote it                            |
| DateSeparator              | a heading                                                                        | readers move from day to day                                     |
| Branches                   | `role="group"`, "Responses"                                                      | the pager is known as one thing                                  |
| BranchPrevious, BranchNext | `aria-disabled` at the ends                                                      | the focused button is not lost                                   |
| Status                     | `aria-live="polite"`, visually hidden, no role                                   | only what is new is read, without interrupting                   |

- Name the Viewport with `aria-label` or `aria-labelledby`, give each Message an Author and a Time, put its text in a Body, and render Status as the last child of Root.
- Only the Body is announced. Buttons, the branch pager and elements in the Body with the data-log-ignore attribute, such as a reasoning trace, stay silent.
- The reader's own messages are not announced. If nothing else says that a message was sent, pass `announce` to it.
- Screen readers name an article and may say "article" as they enter it. Some do not report articles at all unless asked to.
- Give a message a `scroll-margin-top` of the height of a sticky day heading, so a focused one is not covered (WCAG 2.4.11).
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the articles and the announcements has not been tested by hand.

## Focus order

1. Nothing takes focus on mount, and new, streaming and older messages never move it.
2. The Viewport is a tab stop, followed by the current message, the controls in the messages in their order, and JumpToEnd while it is there. The current message is the newest until the reader moves to another.
3. A focused message that is removed gives its focus to the next one, or the one before.
4. `scrollToMessage` of `actionsRef` moves focus only with `{ focus: true }`.

## Or something else

| Component                         | Pick it when                                            |
| --------------------------------- | ------------------------------------------------------- |
| [Log](log)                        | the lines have no author, such as build output          |
| [InfiniteScroll](infinite-scroll) | the reader moves through a feed of posts and more loads |
| [PromptInput](prompt-input)       | only the field that sends a message is needed           |

## Examples

| Example    | How                                                                                                                                         |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`     | A team conversation that opens at its unread marker, with a day heading that stays at the top, sending, and a reply that streams in.        |
| `branches` | An assistant's reply with alternatives: Regenerate adds one and streams it, and the pager steps between them.                               |
| `history`  | Older messages loaded through InfiniteScroll as the reader reaches the start, and a button that scrolls to a pinned message and focuses it. |

## Animation

Message Thread animates nothing and writes its scroll positions at once. Actions shown on hover must also show on `:focus-within`.

```css
.Viewport {
  overflow-y: auto;
  overscroll-behavior: contain;
}
.DateSeparator {
  position: sticky;
  top: 0;
}
.Message {
  scroll-margin-top: 2rem;
}
```
