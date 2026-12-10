# LiveAnnouncer

## Intro

A way to have screen readers speak a message after something happens that the page shows only by sight: an item added to a list, a save that finished, an error. `LiveAnnouncer` renders one visually hidden `div` holding two live regions, a polite one and an assertive one, and the function `announce(message, { politeness })` writes a message into one of them. The part holds the regions; `announce` is a plain function you call from an event handler, an effect or async code, in every framework. There is no provider, hook or service.

Mount one part near the root of the app, once, and call `announce` from anywhere. The part takes no children and writes no role on its own element. Its two children are the regions: the first has `role="status"`, `aria-live="polite"` and `aria-atomic="true"`, the second has `role="alert"`, `aria-live="assertive"` and `aria-atomic="true"`. The element is the style of [Visually Hidden](visually-hidden), so it is out of the layout and still in the accessibility tree. In Angular the part is the attribute directive `[hamurLiveAnnouncer]` on your own `div`.

`announce(message)` is polite: the reader finishes what it is saying first. Pass `{ politeness: 'assertive' }` only for an urgent error or a time-sensitive message, because assertive can cut the reader off, and never right after you move focus. A message that is empty after `trim()` is ignored.

## Pattern

[ARIA19: Using ARIA role=alert or Live Regions to Identify Errors](https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA19) and [ARIA22: Using role=status to present status messages](https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA22), WCAG 4.1.3 Status Messages; the regions are the [status](https://www.w3.org/TR/wai-aria-1.2/#status) and [alert](https://www.w3.org/TR/wai-aria-1.2/#alert) roles

## Keyboard

LiveAnnouncer takes no focus and has no keys. The buttons in the examples are plain buttons: `Enter` and `Space` press them.

## Accessibility

| Part          | Sets                                                                                                                   | So that                                                                           |
| ------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| LiveAnnouncer | the hidden style; no role or ARIA on its element; on its two regions `role`, `aria-live` and `aria-atomic` (see above) | a message written into a region is read by the screen reader without a focus move |

- The region must exist before its first message. A screen reader reads a live region only when it was already in the page and its content then changes; a region created with its text, or one that appears together with the message, is often not read. That is why the part renders both regions empty from the server render, and why `announce` never creates one itself. Render the part at startup, not when the first message is about to be sent. A part mounted less than 200 ms ago holds its first messages until the 200 ms are over, so the reader has seen the region.
- Without a part, nothing is announced. `announce` writes nothing, and in development warns once that no `LiveAnnouncer` is mounted. On the server, with no `document`, it does nothing and does not warn. The message is not kept for a part that mounts later.
- Messages sent in one task are written together: the region's content is one `div` per message, in the order of the calls, and an identical message is written once. The polite and the assertive region batch on their own.
- A message in a later task replaces the earlier content of the region. There is no queue and no minimum gap: whether the reader finishes the earlier message is up to the reader, and an assertive message can clear what is waiting to be spoken.
- The same message sent again while its text is still in the region is a repeat, which readers would ignore, so a word joiner (U+2060) is added to the end of the last message. It is silent and the message is read again. After the clear below, the same message is written plain.
- Seven seconds after a region's last write its content is removed, silently; each write restarts that region's timer. Do not use the region as the place to read what was said: show the message on the page as well, in your own element, if sighted users need it. The examples print what was announced under the buttons; that text has no role of its own.
- A modal that makes the rest of the page inert hides the part near the root from screen readers. hamur's own modal popups (Dialog, Alert Dialog, Drawer) keep live regions exposed, so the part at the root keeps working while they are open. A native `dialog` opened with `showModal()`, or an `aria-modal="true"` dialog from another library, does not: render a second `LiveAnnouncer` inside it. Each message goes to the one part that is nearest to the focus, so a message sent while focus is in the dialog is written in the dialog's part, and one sent with focus elsewhere goes to the root part. Exactly one part receives each message. A part that is `hidden`, `inert` or inside `aria-hidden="true"` is skipped.
- The part gets no language of its own for a message. A `lang` on its element applies to every message.
- Components such as Toast and Combobox announce their own content in a region inside them, and do not call `announce`. Use it for what happens outside any component.
- A visible message, such as an error under a field, is the app's own element with its own `role="status"` or `role="alert"`; the part is for messages that have no place on screen, or that the screen shows only by sight.
- A LiveAnnouncer inside a shadow root works for the messages sent while the focus is inside that root.
- Screen readers: how VoiceOver, NVDA and JAWS read the examples has not been tested by hand.

## Focus order

1. LiveAnnouncer is not focusable; focus passes over it.
2. `announce` never moves the focus.

## Or something else

| Component                          | Pick it when                                                                |
| ---------------------------------- | --------------------------------------------------------------------------- |
| [Visually Hidden](visually-hidden) | the words belong to an element, a label or a caption, and are not a message |
| [Toast](toast)                     | the message shows on screen for a while and has its own announcement        |

## Examples

| Example  | How                                                                                                                                        |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `hero`   | An "Add item" button that announces "Item added" politely, and an "Add with error" button that announces "Could not add item" assertively. |
| `dialog` | A native `dialog` opened with `showModal()` that holds its own LiveAnnouncer; its "Save draft" button announces "Draft saved" into it.     |

## Animation

LiveAnnouncer has no state to animate.
