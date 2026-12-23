# AnnouncementBanner

## Intro

One message that everyone sees and nobody dismisses needs no component: write it in the page, above the `header`, and give it a named `section` if readers should be able to jump to it. AnnouncementBanner is for what an app gets wrong by hand: a dismissal that is kept and does not flash before hydration, several messages of which the most important one shows, a screen reader told only about what arrives later, and a place for focus after a dismissal. It is not a [Toast](toast), which is shown after an action and leaves on a timer, and not a consent prompt, which needs an answer.

`Root` holds the queue as data, `items`, and you write an `Item` for each entry with the same `value`. A server cannot learn from the children which one wins, so the data is on the Root. The entry with the highest `priority` that is not dismissed is shown, ties in the order of the list, one at a time: nothing rotates and there is no timer. `dismissible` set to `false` keeps a message the reader must not lose: its `Close` renders nothing and a stored dismissal does not hide it. Start and end times are yours: filter `items`, and leave out the Items you filtered. An entry with no Item is skipped with a warning in development.

The dismissed values are kept under `storageKey`, `"announcement-banner"` by default, one key for all messages, the newest 50 of them; `null` keeps nothing. Another `storageKey` later, for another account, reads the dismissals kept there. A new message takes a new `value`; new text under the same one stays dismissed. With `storage` "local" the Root renders an inline script after its parts in server HTML, with the nonce of the CSP provider, which hides the dismissed messages before the first paint. Safari removes what a script stored after seven days of use without a visit to the site, so a message can come back there. With `storage` "cookie" there is no script: the server reads the request and passes the result.

```ts
import { readAnnouncementBannerStorage } from '@hamur/ui-core'

const defaultDismissed = readAnnouncementBannerStorage(request.headers.get('cookie')) ?? []
```

When you pass `dismissed`, your app holds the list: nothing is read or written. `onDismissedChange` reports every change with its reason, `close-press`, `storage` for another tab or another `storageKey`, or `imperative-action`, and `details.cancel()` keeps the message. `actionsRef` holds `dismiss(value)` and `reset(value)`, for a link that says not to show it again or a settings page.

Render the messages on the server. One fetched in the browser appears after the page and moves it down, and counts as arriving on every load until it is dismissed.

The banner does not pin itself and has no height variable. Without pinning it is an ordinary block at the top of the page. To keep it on screen, wrap the Root in [Sticky](sticky) above the header: Sticky measures it, stacks the header under it and pads the scroll container, and when nothing is shown the offsets go back to zero. A pinned banner over a pinned header can leave a short screen with no room, so unpin it at small heights.

A web page writes `<hamur-announcement-banner>` with its parts and gets the inline script's text from `getAnnouncementBannerPrehydrationScript` in `@hamur/ui-web/server`, to write in a `script` element as the banner's last child.



## Pattern

A named [region landmark](https://www.w3.org/WAI/ARIA/apg/practices/landmark-regions/) and, for later messages, a [status message](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html). It is not the ARIA `banner` landmark, which is the page's header: the strip takes no `role="banner"`

## Keyboard

AnnouncementBanner has no keys of its own. Tab moves through the links and the Close of the message shown, in the order of the document, and Enter or Space on the Close dismisses it, as on any button. There is no Escape and no shortcut to reach it: nothing is open over the page.

## Accessibility

| Part   | Sets                                                                      | So that                                                                 |
| ------ | ------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Region | a `section` named by `labels.region`, "Announcements"; `hidden` while empty | the strip is found among the landmarks                                  |
| Item   | `role="group"`, `tabindex="-1"`; `hidden` unless shown, `inert` while leaving | focus can land on the next message without pressing its Close           |
| Close  | a `button` named by `labels.close`, "Dismiss announcement"                 | the icon has a name                                                     |
| Status | a visually hidden `role="status"`, polite and atomic                      | a message that arrives after the page loaded is said once               |

- Put the Root after the skip link and before the header, where it is seen. Keep the Status in the Root and outside the Region, so it is never hidden with it.
- Nothing is announced at load: the messages there are read with the page. Later, a message that becomes the shown one and was not in `items` at load is said, its `announcement` or the visible text of its Item without the Close. A dismissal, a reset and another tab say nothing. There is no assertive setting: an app that must interrupt calls the live announcer itself.
- A more important message that arrives while focus is in the shown one waits until focus leaves it.
- Do not give a message `role="alert"`: a server rendered one may be spoken on every load.
- Without a Status, development warns when a message arrives and nothing is said.
- Urgency is not color alone: say it in the text. Give the Close at least 24 by 24 pixels.
- Screen readers: how VoiceOver, NVDA and JAWS read the examples has not been tested by hand.

## Focus order

1. Nothing takes focus on mount or when a message arrives.
2. When the shown message goes while it holds focus, by its Close, `actionsRef`, another tab or the app removing it, focus moves to the next message itself, not to its Close, so a second Enter cannot dismiss it unread.
3. After the last message it goes to `finalFocus`, else back to the element it came from, else to the next element after the banner. Never to the start of the page.
4. A dismissal that did not hold focus moves nothing. Safari does not focus a clicked button, so a pointer user there stays where they were.

## Or something else

| Component                  | Pick it when                                              |
| -------------------------- | --------------------------------------------------------- |
| [Toast](toast)             | the message answers an action and leaves by itself        |
| [AlertDialog](alert-dialog) | the reader has to answer before going on                  |
| [Sticky](sticky)           | a bar only has to stay at the edge, with nothing to close |

## Examples

| Example   | How                                                                                                                                                 |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`    | Two messages above a header, not pinned: the one with `priority` shows first, a dismissal is kept across reloads, and a button calls `reset`.      |
| `outage`  | A message with `dismissible` set to `false`, wrapped in Sticky above a pinned header; resolving it shows the queued one. Unpins at small heights. |
| `arrival` | A more important message added after load is said by the Status; the app holds `dismissed`, and `finalFocus` is the button that published it.      |

## Animation

The leaving Item has `data-ending-style` until its transition or animation ends, and is gone at once when it has none. The entering one has `data-starting-style`. Put both in the same grid cell, so they cross over in place, and set `display` only while a part is not `hidden`.

```css
.Region:not([hidden]) {
  display: grid;
}
.Item:not([hidden]) {
  grid-area: 1 / 1;
}
.Item[data-starting-style],
.Item[data-ending-style] {
  opacity: 0;
}
@media (prefers-reduced-motion: no-preference) {
  .Item {
    transition: opacity 0.2s;
  }
}
```
