# Drawer

## Intro

A panel that slides in from the edge of the screen. It is a dialog with gestures added: swipe to dismiss, snap points, and an indent effect for the page behind.

## Pattern

Dialog (modal by default)

## Keyboard

Drawer takes Dialog's keys: `Escape` closes it, and `Tab` stays inside the popup while it is modal.

## Accessibility

| Part      | Sets                                                                           | So that                                                               |
| --------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| Trigger   | `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls`                     | a screen reader says the button opens a dialog and whether it is open |
| Popup     | `role="dialog"`, `aria-labelledby` to Title, `aria-describedby` to Description | the drawer is announced as a dialog with its heading and description  |
| Popup     | `aria-hidden="true"` on the rest of the page while `modal` is on               | a screen reader stays inside the drawer                               |
| Backdrop  | `role="presentation"`                                                          | the overlay is not read                                               |
| SwipeArea | `role="presentation"`, `aria-hidden="true"`                                    | the invisible gesture area is not read or reached                     |

## Focus order

1. Opening moves focus to Popup, or to `initialFocus`.
2. `Tab` and `Shift+Tab` stay inside the popup while it is modal; with `modal` off, focus can leave.
3. Closing returns focus to the Trigger that opened it, or to `finalFocus`.

## Or something else

Pick by whether the panel needs gestures.

| Component          | Pick it when                                                                        |
| ------------------ | ----------------------------------------------------------------------------------- |
| [Dialog](dialog)   | the panel needs no swipe or snap points; a positioned dialog slides in just as well |
| [Popover](popover) | the content belongs to one control and should sit next to it                        |
| [Toast](toast)     | the message is short, needs no answer and leaves on its own                         |

## Examples

| Example                  | How                                                                                             |
| ------------------------ | ----------------------------------------------------------------------------------------------- |
| `hero`                   | A bottom sheet that closes with a swipe down.                                                   |
| `position`               | `swipeDirection` matches the side the drawer comes from.                                        |
| `nested`                 | A drawer opens another; `data-nested-drawer-open` and `--nested-drawers` style the ones behind. |
| `snap-points`            | `snapPoints` stops a bottom sheet at preset heights.                                            |
| `virtual-keyboard-aware` | VirtualKeyboardProvider keeps the focused field visible above a software keyboard.              |
| `indent-provider`        | Provider, Indent and IndentBackground scale the page down while a drawer is open.               |
| `non-modal`              | `modal` off and `disablePointerDismissal` keep the page usable and the drawer open.             |
| `swipe-area`             | SwipeArea along the edge opens the drawer with a swipe.                                         |

## Coming from @base-ui/react

Decision 91 (`BREAKING.md`): a Popup and its Backdrop written without their Portal render where they are written and open in the browser's top layer, above `overflow`, transforms and every `z-index`. In `@base-ui/react` the same markup throws "<Drawer.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
// Before: portaled to the body
<Drawer.Root>
  <Drawer.Trigger>Open</Drawer.Trigger>
  <Drawer.Portal>
    <Drawer.Backdrop />
    <Drawer.Viewport>
      <Drawer.Popup>…</Drawer.Popup>
    </Drawer.Viewport>
  </Drawer.Portal>
</Drawer.Root>

// After: in place, in the top layer
<Drawer.Root>
  <Drawer.Trigger>Open</Drawer.Trigger>
  <Drawer.Backdrop />
  <Drawer.Viewport>
    <Drawer.Popup>…</Drawer.Popup>
  </Drawer.Viewport>
</Drawer.Root>
```

In Angular, drop the `ng-template hamurDrawerPortal` and keep the parts where they are:

```html
<ng-container hamurDrawerRoot>
  <button hamurDrawerTrigger>Open</button>
  <div hamurDrawerBackdrop class="backdrop"></div>
  <div hamurDrawerViewport class="viewport">
    <div hamurDrawerPopup class="popup">…</div>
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
- The Backdrop is shown just before the Viewport, so the Popup is above it. Without a Viewport the Popup itself joins the top layer. Swipe to dismiss, snap points and the virtual keyboard work the same in the top layer.
- Escape, an outside press, nesting, focus return, the focus trap, the scroll lock and the `aria-hidden` of the rest of the page are the same as with a Portal: the browser's light dismiss and `showModal()` are not used. The page outside the Popup's ancestors is hidden from screen readers; the trigger is not.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Popup in place; give it `position: fixed` and a `z-index` in your CSS.

## Animation

```css
.Popup {
  transform: translateY(var(--drawer-swipe-movement-y));
}

@media (prefers-reduced-motion: no-preference) {
  .Popup {
    transition: transform 450ms cubic-bezier(0.32, 0.72, 0, 1);
  }

  .Popup[data-ending-style] {
    transition-duration: calc(var(--drawer-swipe-strength) * 400ms);
  }
}

.Popup[data-starting-style],
.Popup[data-ending-style] {
  transform: translateY(100%);
}

.Popup[data-swiping] {
  transition-duration: 0ms;
}
```

With reduced motion the drawer appears and leaves at once, and still follows the finger while swiping: Base UI waits only for animations that run.
