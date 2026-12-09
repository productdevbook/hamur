# Dialog

## Intro

A popup that opens on top of the entire page. It moves focus inside, keeps it there while the dialog is modal, and gives it back to the trigger when it closes.

## Pattern

Dialog (modal by default)

## Keyboard

| Keys               | Does                                                                       | Part  | Test                                                                                                                                 |
| ------------------ | -------------------------------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `Escape`           | Closes the dialog and returns focus to the trigger                         | Popup | `src/dialog/root/DialogRoot.test.tsx` "emits a single internal openchange when closing on Escape"                                    |
| `Escape`           | With several dialogs open, closes only the one on top                      | Popup | `src/dialog/root/DialogRoot.test.tsx` "closes one sibling dialog per Escape press when several open together"                        |
| `Tab`, `Shift+Tab` | Moves between the popup's controls; focus wraps inside while `modal` is on | Popup | `src/dialog/popup/DialogPopup.test.tsx` "keeps trap-focus tab cycling inside the popup when wrapped by a display: contents ancestor" |

## Accessibility

| Part     | Sets                                                             | So that                                                               |
| -------- | ---------------------------------------------------------------- | --------------------------------------------------------------------- |
| Trigger  | `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls`       | a screen reader says the button opens a dialog and whether it is open |
| Popup    | `role="dialog"`                                                  | the popup is announced as a dialog                                    |
| Popup    | `aria-labelledby` to Title, `aria-describedby` to Description    | the dialog is announced with its heading and its description          |
| Popup    | `aria-hidden="true"` on the rest of the page while `modal` is on | a screen reader stays inside the dialog                               |
| Backdrop | `role="presentation"`                                            | the overlay is not read                                               |
| Viewport | `role="presentation"`                                            | the positioning container is not read                                 |

## Focus order

1. Opening moves focus to the first focusable element in Popup (to Popup itself when opened by touch), or to `initialFocus`.
2. `Tab` and `Shift+Tab` move through the popup's controls and wrap at either end while the dialog is modal.
3. Closing returns focus to the Trigger that opened it, or to `finalFocus`.

## Or something else

Pick by what the person has to do and what happens to the page behind.

| Component                   | Pick it when                                                                    |
| --------------------------- | ------------------------------------------------------------------------------- |
| [AlertDialog](alert-dialog) | the person must answer before going on; a click outside does not close it       |
| [Drawer](drawer)            | the panel slides from an edge and should follow a swipe or snap to points       |
| [Popover](popover)          | the content belongs to one control, stays next to it and leaves the page usable |
| [Menu](menu)                | the popup is a list of actions                                                  |

## Examples

| Example                        | How                                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `hero`                         | A trigger opens a modal dialog with a title, a description and a close button.                          |
| `nested`                       | A dialog opens another; the parent styles itself with `data-nested-dialog-open` and `--nested-dialogs`. |
| `focus-management`             | `initialFocus` and `finalFocus` choose where focus goes on open and on close.                           |
| `outside-scroll`               | Viewport scrolls and the popup grows past the bottom edge.                                              |
| `inside-scroll`                | Viewport positions the popup; a container inside it scrolls.                                            |
| `uncontained`                  | Content that looks outside the popup stays inside Popup, so it keeps its tab order.                     |
| `detached-triggers-simple`     | A trigger outside Root opens it through a `handle`.                                                     |
| `detached-triggers-controlled` | Several triggers share one controlled dialog and pass a `payload`.                                      |
| `open-from-menu`               | A menu item opens the dialog.                                                                           |

## Coming from @base-ui/react

Decision 91 (`BREAKING.md`): a Popup and its Backdrop written without their Portal render where they are written and open in the browser's top layer, above `overflow`, transforms and every `z-index`. In `@base-ui/react` the same markup throws "<Dialog.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
// Before: portaled to the body
<Dialog.Root>
  <Dialog.Trigger>Open</Dialog.Trigger>
  <Dialog.Portal>
    <Dialog.Backdrop />
    <Dialog.Viewport>
      <Dialog.Popup>…</Dialog.Popup>
    </Dialog.Viewport>
  </Dialog.Portal>
</Dialog.Root>

// After: in place, in the top layer
<Dialog.Root>
  <Dialog.Trigger>Open</Dialog.Trigger>
  <Dialog.Backdrop />
  <Dialog.Viewport>
    <Dialog.Popup>…</Dialog.Popup>
  </Dialog.Viewport>
</Dialog.Root>
```

In Angular, drop the `ng-template hamurDialogPortal` and keep the parts where they are:

```html
<ng-container hamurDialogRoot>
  <button hamurDialogTrigger>Open</button>
  <div hamurDialogBackdrop class="backdrop"></div>
  <div hamurDialogViewport class="viewport">
    <div hamurDialogPopup class="popup">…</div>
  </div>
</ng-container>
```

The browser's popover box (`inset: 0`, `width` and `height: fit-content`, `margin: auto`, a border, padding, `overflow: auto` and the canvas colors) applies to the Viewport (the element in the top layer, the Popup inside it) and the Backdrop, and nothing resets it inline. Reset it in your CSS and place the Popup yourself:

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

- The Viewport and the Backdrop get `popover="manual"` once the client binds them; the server HTML has no `popover` attribute. Without a Portal they stay in the document while closed, hidden.
- The Backdrop is shown just before the Viewport, so the Popup is above it. Without a Viewport the Popup itself joins the top layer.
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

With reduced motion there is no transition, and the dialog mounts and unmounts at once: Base UI waits only for animations that run.
