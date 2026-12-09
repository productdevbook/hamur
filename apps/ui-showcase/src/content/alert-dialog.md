# AlertDialog

## Intro

A dialog that requires a response to proceed. A click outside does not close it; the person answers with one of its buttons or presses `Escape`.

## Pattern

Alert dialog (always modal)

## Keyboard

| Keys     | Does                                                                    | Part  | Test                                                                                                 |
| -------- | ----------------------------------------------------------------------- | ----- | ---------------------------------------------------------------------------------------------------- |
| `Escape` | Closes the alert dialog and returns focus to the trigger that opened it | Popup | `test/dialogRootSharedTests.tsx` "reports the trigger the popup was opened from for an Escape close" |

## Accessibility

| Part     | Sets                                                          | So that                                                               |
| -------- | ------------------------------------------------------------- | --------------------------------------------------------------------- |
| Trigger  | `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls`    | a screen reader says the button opens a dialog and whether it is open |
| Popup    | `role="alertdialog"`                                          | the popup is announced as an alert that needs an answer               |
| Popup    | `aria-labelledby` to Title, `aria-describedby` to Description | the question and its consequence are read when it opens               |
| Popup    | `aria-hidden="true"` on the rest of the page                  | a screen reader stays inside until the person answers                 |
| Backdrop | `role="presentation"`                                         | the overlay is not read                                               |
| Viewport | `role="presentation"`                                         | the positioning container is not read                                 |

## Focus order

1. Opening moves focus to the first focusable element in Popup, or to `initialFocus`. Put the safe choice first.
2. `Tab` and `Shift+Tab` stay inside the popup and wrap at either end.
3. Closing returns focus to the Trigger that opened it, or to `finalFocus`.

## Or something else

Pick by whether the person can dismiss it without answering.

| Component          | Pick it when                                                  |
| ------------------ | ------------------------------------------------------------- |
| [Dialog](dialog)   | a click outside may close it, or it can be non-modal          |
| [Popover](popover) | the question belongs to one control and the page stays usable |
| [Toast](toast)     | the message needs no answer and can disappear on its own      |

## Examples

| Example                        | How                                                                   |
| ------------------------------ | --------------------------------------------------------------------- |
| `hero`                         | A trigger asks for confirmation before discarding a draft.            |
| `detached-triggers-simple`     | A trigger outside Root opens it through a `handle`.                   |
| `detached-triggers-controlled` | `open` with `triggerId` lets several triggers share one alert dialog. |
| `open-from-menu`               | A menu item opens the alert dialog by setting `open`.                 |

## Coming from @base-ui/react

Decision 91 (`BREAKING.md`): a Popup and its Backdrop written without their Portal render where they are written and open in the browser's top layer, above `overflow`, transforms and every `z-index`. In `@base-ui/react` the same markup throws "<AlertDialog.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
// Before: portaled to the body
<AlertDialog.Root>
  <AlertDialog.Trigger>Open</AlertDialog.Trigger>
  <AlertDialog.Portal>
    <AlertDialog.Backdrop />
    <AlertDialog.Popup>…</AlertDialog.Popup>
  </AlertDialog.Portal>
</AlertDialog.Root>

// After: in place, in the top layer
<AlertDialog.Root>
  <AlertDialog.Trigger>Open</AlertDialog.Trigger>
  <AlertDialog.Backdrop />
  <AlertDialog.Popup>…</AlertDialog.Popup>
</AlertDialog.Root>
```

In Angular, drop the `ng-template hamurAlertDialogPortal` and keep the parts where they are:

```html
<ng-container hamurAlertDialogRoot>
  <button hamurAlertDialogTrigger>Open</button>
  <div hamurAlertDialogBackdrop class="backdrop"></div>
  <div hamurAlertDialogPopup class="popup">…</div>
</ng-container>
```

The browser's popover box (`inset: 0`, `width` and `height: fit-content`, `margin: auto`, a border, padding, `overflow: auto` and the canvas colors) applies to the Popup and the Backdrop in the top layer, and nothing resets it inline. Reset it in your CSS and place the Popup yourself:

```css
:where([popover]) {
  inset: auto;
  width: auto;
  height: auto;
  margin: 0;
  padding: 0;
  border: 0;
  overflow: visible;
  background: none;
  color: inherit;
}
```

- The Popup and the Backdrop get `popover="manual"` once the client binds them; the server HTML has no `popover` attribute. Without a Portal they stay in the document while closed, hidden.
- The Backdrop is shown just before the Popup, so the Popup is above it.
- Escape, an outside press, nesting, focus return, the focus trap, the scroll lock and the `aria-hidden` of the rest of the page are the same as with a Portal: the browser's light dismiss and `showModal()` are not used. The page outside the Popup's ancestors is hidden from screen readers; the trigger is not.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Popup in place; give it `position: fixed` and a `z-index` in your CSS.

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .Backdrop,
  .Popup {
    transition:
      opacity 150ms,
      transform 150ms;
  }
}

.Backdrop[data-starting-style],
.Backdrop[data-ending-style] {
  opacity: 0;
}

.Popup[data-starting-style],
.Popup[data-ending-style] {
  opacity: 0;
  transform: scale(0.98);
}
```

With reduced motion there is no transition, and the alert dialog mounts and unmounts at once: Base UI waits only for animations that run.
