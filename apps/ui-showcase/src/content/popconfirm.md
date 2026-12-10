# Popconfirm

## Intro

A small popup anchored to a button that asks the person to confirm an action before it runs. It is built on [Popover](popover) and adds two buttons and a pending state: `Cancel` closes it, and `Confirm` calls `onConfirm` on the Root. A press on the Trigger toggles it; there is no hover or focus opening, because a question the person did not ask for is a change of context.

When the popup opens, focus moves to `Cancel`, so the safe answer is one key away and `Confirm` is never focused by default. Set the Popup's `initialFocus` to choose another element, or `false` to leave focus where it is. Closing returns focus to the Trigger, or to the Popup's `finalFocus`: give one when `Confirm` removes the Trigger, as a deleted row does.

`onConfirm(details)` is a prop of the Root. It gets `reason`, `event`, `trigger`, `payload`, `signal`, `cancel()` and a flag that says it was called. When it returns anything but a promise, the popup closes with the reason `'confirm-press'`, unless `details.cancel()` was called. When it returns a promise, the popup is pending until the promise settles: `Popup`, `Cancel` and `Confirm` get `data-pending`, `Confirm` gets `aria-disabled="true"` and a press on it does nothing, and a fulfilled promise closes the popup. With no `onConfirm`, a press on `Confirm` closes it.

A rejected promise ends the pending state and keeps the popup open with `Confirm` usable again; the rejection is not swallowed, so the browser reports it as unhandled. While pending, an outside press, a focus move out and a press on the Trigger do not close the popup. `Escape`, `Cancel`, `handle.close()` and a controlled `open` turning false do, and each aborts `details.signal`, so a request started in `onConfirm` can stop; a settlement after that is ignored.

There is no callback for `Cancel`. To undo something when the person says no, listen to `onOpenChange` for `!open && details.reason !== 'confirm-press'`: that covers `Cancel`, `Escape` and an outside press. The reasons are `'trigger-press'`, `'outside-press'`, `'escape-key'`, `'focus-out'`, `'cancel-press'`, `'confirm-press'` and `'imperative-action'`.

Popconfirm ships no text. Title, Description, `Cancel` and `Confirm` render the children you give them, and any "Deleting…" label is yours, from the `pending` state of the parts. Positioner, Arrow and animation attributes are Popover's.

## Pattern

[Alert Dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/) in the WAI-ARIA Authoring Practices; [alertdialog role](https://www.w3.org/TR/wai-aria-1.2/#alertdialog) in WAI-ARIA 1.2

## Keyboard

| Keys               | Does                                                                       | Part    | Test                                                                                                                                            |
| ------------------ | -------------------------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space`   | Open or close the popconfirm                                               | Trigger | `../behavior-tests/src/popconfirm/Popconfirm.test.tsx` "closes with trigger-press on a second press of the Trigger"                             |
| `Enter`, `Space`   | Press `Cancel`: closes and returns focus to the Trigger                    | Cancel  | `../behavior-tests/src/popconfirm/Popconfirm.test.tsx` "closes with cancel-press, returns focus to the Trigger and does not call onConfirm"     |
| `Enter`, `Space`   | Press `Confirm`: calls `onConfirm`, then closes                            | Confirm | `../behavior-tests/src/popconfirm/Popconfirm.test.tsx` "calls onConfirm once, then closes with confirm-press, passing the details of the press" |
| `Tab`, `Shift+Tab` | Move between `Cancel` and `Confirm`; focus stays inside and wraps          | Popup   | `../behavior-tests/src/popconfirm/Popconfirm.test.tsx` "cycles Tab and Shift+Tab between Cancel and Confirm while open by default"              |
| `Escape`           | Closes the popconfirm and returns focus to the Trigger, also while pending | Popup   | `../behavior-tests/src/popconfirm/Popconfirm.test.tsx` "closes with escape-key on Escape"                                                       |

## Accessibility

| Part    | Sets                                                          | So that                                                                       |
| ------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Trigger | `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls`    | a screen reader says the button opens a dialog and whether it is open         |
| Popup   | `role="alertdialog"`, `tabindex="-1"`                         | the popup is announced as an alert that needs an answer                       |
| Popup   | `aria-labelledby` to Title, `aria-describedby` to Description | the question and its consequence are read when it opens                       |
| Confirm | `aria-disabled="true"` and `data-pending` while pending       | the button keeps focus while it waits, which the native `disabled` would drop |

- The Popup is modal by default (`modal` is `'trap-focus'`): `Tab` cycles inside it and the rest of the page is hidden from assistive technology, while the page still scrolls and a press outside closes it. `modal={true}` also locks scroll and blocks the page; `modal={false}` is Popover's non-modal popup.
- Render a `Cancel`. Without one, a touch screen reader user has no way to close the popup, and in development it warns once. A Popup with no Title and no `aria-label` warns too.
- Pending sets no `aria-busy` and announces nothing. Announce the outcome yourself, after focus is back, for example with `announce` from [Live Announcer](live-announcer).
- Screen readers: how VoiceOver, NVDA and JAWS treat the examples has not been tested by hand.

## Focus order

1. Opening moves focus to `Cancel`, or to the Popup when there is no `Cancel`, or to `initialFocus`.
2. `Tab` and `Shift+Tab` stay inside the popup and wrap at either end. `Cancel` comes first, then `Confirm`.
3. Closing returns focus to the Trigger that opened it, or to `finalFocus`.

## Or something else

| Component                    | Pick it when                                                 |
| ---------------------------- | ------------------------------------------------------------ |
| [Popover](popover)           | the popup holds content or controls and asks no question     |
| [Alert Dialog](alert-dialog) | the question needs the whole page, centered, with a backdrop |
| [Dialog](dialog)             | the person fills in something before answering               |

## Examples

| Example | How                                                                                                                              |
| ------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `hero`  | A Delete button opens a popconfirm with Title, Description, `Cancel` and `Confirm`; focus starts on `Cancel`.                    |
| `async` | `onConfirm` returns a promise: `Confirm` shows `data-pending` until it settles, and `Cancel` and `Escape` still close the popup. |

## Coming from @base-ui/react

Popconfirm takes Popover's Positioner, so decision 91 applies (`BREAKING.md`, and [Popover](popover)'s section): a Positioner written without its Portal renders in place in the browser's top layer instead of throwing "<Popconfirm.Portal> is missing".

```tsx
<Popconfirm.Root onConfirm={remove}>
  <Popconfirm.Trigger>Delete</Popconfirm.Trigger>
  <Popconfirm.Positioner>
    <Popconfirm.Popup>
      <Popconfirm.Title>Delete this row?</Popconfirm.Title>
      <Popconfirm.Cancel>Cancel</Popconfirm.Cancel>
      <Popconfirm.Confirm>Delete</Popconfirm.Confirm>
    </Popconfirm.Popup>
  </Popconfirm.Positioner>
</Popconfirm.Root>
```

A Popconfirm opened from an in-place popup (a row menu written without its Portal) is written without its Portal too, so it opens above it.

## Animation

```css
.Popup {
  transition:
    opacity 150ms,
    transform 150ms;
}

.Popup[data-starting-style],
.Popup[data-ending-style] {
  opacity: 0;
  transform: scale(0.96);
}

.Confirm[data-pending] {
  cursor: progress;
  opacity: 0.6;
}
```

Wrap the transition in `@media (prefers-reduced-motion: no-preference)` to skip the motion for people who ask for less. Style the pending state with `data-pending`, not with `:disabled`: `Confirm` is never natively disabled while it waits.
