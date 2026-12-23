# LoadingOverlay

## Intro

A cover over one region of a page while that region is busy, such as a form being saved or a table being re-fetched. It blocks the region for every input, shows the spinner, text or progress you put in it, says so to a screen reader, and gives the region back with focus where it was.

The platform alone is often enough. `inert` blocks a region, `aria-busy` marks it, and a `progress` element without a `value` shows that something is running: if the load is always long, focus is never inside the region and nothing has to be announced, use those. A wait that belongs to one button is the pending state of a [Button](button), a task with a known length is a [Progress](progress), content that does not exist yet is a placeholder or the loading part of [InfiniteScroll](infinite-scroll), and a wait that takes the whole page is a modal [Dialog](dialog). LoadingOverlay is for the order between those pieces: the delay, the minimum time, and focus and announcements around `inert`.

`LoadingOverlay.Root` holds two siblings: `Content`, your region, and `Overlay`, what covers it. There is no spinner part, and the component places and paints nothing. Position the Root and lay the Overlay over it.

`loading` is yours: the component never ends a load.

| Prop | Default | |
| --- | --- | --- |
| `delay` | `200` | Milliseconds before the overlay shows and the region is blocked. A shorter load shows nothing and announces nothing. `0` blocks at once. |
| `minDuration` | `500` | Milliseconds the overlay stays once shown, so it does not blink. |
| `finalFocus` | the focused element | Where focus goes when the region is given back; `false` leaves it on the Root. |
| `labels` | Loading, Loading finished | The announced texts. An empty one announces nothing. |

`onBlockedChange(blocked)` reports when the region is blocked and when it is given back. On `false` its controls can be focused already, so a focus call of yours, to an invalid field for example, wins. In Vue it is `@blocked-change`, in Angular `(blockedChange)` with `{ value, details }`, and in the web components a `blockedchange` event with the same two in its `detail`.

Within `delay` the region still takes input. A button that must not be pressed twice needs its own pending state, or `delay={0}`.

## Pattern

A status message ([WCAG 4.1.3](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)) over an [inert](https://html.spec.whatwg.org/multipage/interaction.html#inert-subtrees) region. The ARIA Authoring Practices have no loading pattern.

## Keyboard

LoadingOverlay has no keys. While the region is blocked, Tab and Shift+Tab pass over the Content, and a button in the Overlay, such as Cancel, is an ordinary tab stop. There is no Escape.

## Accessibility

| Part | Sets | So that |
| --- | --- | --- |
| Root | a status region as its last child | the start and the end of a wait are announced, politely |
| Root | `tabindex="-1"`, only while it holds focus | focus is not dropped on the body, and Tab goes on from the region |
| Content | `inert` while the overlay is shown | nothing in the region can be clicked, focused, selected or read |
| Content | `aria-busy="true"` while `loading` | assistive technology that honours it can wait for the new content |
| Overlay | `inert` while it is not shown or is leaving | a leaving or kept overlay takes no input |

- Blocking starts when the overlay shows, not when `loading` starts, so nothing is blocked while it is not visibly covered.
- Give a decorative spinner `aria-hidden="true"`: the status region already says that the region is loading.
- A message you render inside the Content while it is still blocked is not announced. Show errors outside the Content, or from `onBlockedChange` when it reports `false`.
- Do not put `aria-busy` on the Root or around it: some screen readers then stay silent about the status region inside.
- A popup that is already open, with its trigger inside the Content, is rendered outside the region and stays usable. Close it when the load starts.
- A modal `dialog` opened from inside a blocked region still works, as the platform lets it escape `inert`.
- A field that validates on blur does so when focus leaves it for the Root.
- `inert` does not stop a form from being submitted by script, and its values stay in the form's data.
- A spinner that moves for more than five seconds is essential while nothing can be done; stop its animation under a reduced motion preference.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the examples has not been tested by hand.
- With `loading` true on the server, the Overlay is rendered at once and the Content is `inert`, without the delay and without a minimum time after hydration. Without JavaScript that region stays blocked.
- In the web components, `<hamur-loading-overlay>` is the Root, `<hamur-loading-overlay-content>` and `<hamur-loading-overlay-overlay>` are the other two. Give the first two `display: block`. The children of an Overlay that is not shown are not in the document; `keep-mounted` keeps them there, for a script that looks up a Cancel button in it.

## Focus order

1. Nothing takes focus on mount.
2. When the region is blocked while focus is inside it, focus moves to the Root, without scrolling. Focus that is elsewhere stays where it is.
3. When the region is given back, focus returns to the element it was on, if it is still on the Root or in the Overlay. A focus you have moved since is left alone.
4. If that element is gone or disabled, focus stays on the Root.

## Or something else

| Component | Pick it when |
| --- | --- |
| [Button](button) | one button waits for its own action |
| [Progress](progress) | the length of a task is known and the page stays usable |
| [Dialog](dialog) | the whole page has to wait |
| [InfiniteScroll](infinite-scroll) | more items are loading below the ones already there |

## Examples

| Example | How |
| --- | --- |
| `hero` | A form is saved: the region is blocked, focus leaves the form and comes back, and a message outside it says so. |
| `refresh` | A list is re-fetched: a 100 ms refresh shows nothing, a slow one covers a tall list with a spinner that stays in view. |
| `progress` | An import with a [Progress](progress) bar and a Cancel button in the Overlay. |

## Animation

The Overlay has `data-starting-style` as it enters and `data-ending-style` as it leaves, and is removed when its transition ends. With `keepMounted` it stays in the DOM with `hidden`, so a `display` of your own needs a `[hidden]` rule.

```css
.Root {
  position: relative;
}
.Overlay {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: color-mix(in srgb, Canvas 85%, transparent);
  transition: opacity 0.15s;
}
.Overlay[hidden] {
  display: none;
}
.Overlay[data-starting-style],
.Overlay[data-ending-style] {
  opacity: 0;
}
```

In a tall region, keep the spinner in view with `position: sticky` on an element inside the Overlay.
