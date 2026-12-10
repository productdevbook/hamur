# Toast

## Intro

Generates toast notifications. A toast manager adds, updates and closes toasts; the viewport stacks them, announces them politely and lets keyboard users jump in with `F6`.

## Pattern

Live region of non-modal dialogs

## Keyboard

| Keys        | Does                                                           | Part     | Test                                                                                                                        |
| ----------- | -------------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------- |
| `F6`        | Moves focus to the viewport                                    | Viewport | `src/toast/viewport/ToastViewport.test.tsx` "gets focused when F6 is pressed"                                               |
| `Tab`       | From the focused viewport, moves to the first toast            | Viewport | `src/toast/viewport/ToastViewport.test.tsx` "focuses first toast upon tab after viewport is focused"                        |
| `Shift+Tab` | From the first toast, returns focus to where it was before     | Viewport | `src/toast/viewport/ToastViewport.test.tsx` "returns focus to previous element when pressing shift+Tab on first toast"      |
| `F6`        | From inside the viewport, returns focus to where it was before | Viewport | `src/toast/viewport/ToastViewport.test.tsx` "returns focus to previous element when F6 is pressed from inside the viewport" |
| `Escape`    | Closes the focused toast                                       | Root     | `src/toast/root/ToastRoot.test.tsx` "closes when pressing escape"                                                           |

## Accessibility

| Part     | Sets                                                                                     | So that                                                                   |
| -------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Viewport | `role="region"`, `aria-label="Notifications"`                                            | screen reader users can find the toasts as a landmark                     |
| Viewport | `aria-live="polite"`, `aria-relevant="additions text"`, `aria-atomic="false"`            | a new toast is read when the reader is idle, without rereading the others |
| Viewport | a visually hidden `role="alert"` copy of each high-priority toast while focus is outside | urgent toasts are announced at once                                       |
| Root     | `role="dialog"` (`role="alertdialog"` for a high-priority toast), `aria-modal="false"`   | a focused toast is read as a small dialog that does not block the page    |
| Root     | `aria-labelledby` to Title, `aria-describedby` to Description                            | the toast is announced with its heading and message                       |
| Close    | `aria-hidden` while the stack is collapsed and not focused                               | hidden close buttons are not read                                         |
| Arrow    | `aria-hidden="true"`                                                                     | the decorative arrow is not read                                          |

## Focus order

1. Toasts never take focus on their own; the page keeps it.
2. `F6` moves focus to Viewport, and `Tab` moves on to the first toast and through its buttons.
3. `Shift+Tab` from the first toast, or `F6` again, returns focus to where it was.

## Or something else

Pick by whether the person has to answer.

| Component                   | Pick it when                                           |
| --------------------------- | ------------------------------------------------------ |
| [AlertDialog](alert-dialog) | the message needs a response before the person goes on |
| [Popover](popover)          | the person opens the content themselves from a button  |
| [Tooltip](tooltip)          | the text is a short visual hint for a control          |

## Examples

| Example           | How                                                                                                            |
| ----------------- | -------------------------------------------------------------------------------------------------------------- |
| `hero`            | A button adds a toast with a title, a description and a close button.                                          |
| `anchored`        | Positioner and Arrow place a toast next to the button that made it, in its own Provider.                       |
| `position`        | The Viewport and Root styles move the stack to the top center.                                                 |
| `undo`            | An Action button inside the toast undoes what was done.                                                        |
| `promise`         | One toast moves from loading to success or error, styled by `data-type`.                                       |
| `custom`          | A toast carries custom data that its rendering reads.                                                          |
| `deduplicate`     | Adding the same toast again updates it in place and replays a pulse.                                           |
| `varying-heights` | `--toast-frontmost-height` clamps the stack to the front toast, and `data-behind` hides the content behind it. |

## Coming from @base-ui/react

Decision 91 (`BREAKING.md`): a Viewport written without its Portal renders where it is written and, while it holds a toast, opens in the browser's top layer, above `overflow`, transforms, every `z-index` and the popups in the top layer. In `@base-ui/react` the same markup renders in place, under a modal Dialog's backdrop. With a Portal nothing changes, and that stays the default.

```tsx
// Before: portaled to the body
<Toast.Provider>
  <Toast.Portal>
    <Toast.Viewport>
      <ToastList />
    </Toast.Viewport>
  </Toast.Portal>
</Toast.Provider>

// After: in place, in the top layer while a toast is shown
<Toast.Provider>
  <Toast.Viewport>
    <ToastList />
  </Toast.Viewport>
</Toast.Provider>
```

In Angular, drop the `ng-template hamurToastPortal` and keep the Viewport where it is:

```html
<div hamurToastViewport class="viewport">…</div>
```

The browser's popover box (`inset: 0`, `width` and `height: fit-content`, `margin: auto`, a border, padding, `overflow: auto` and the canvas colors) applies to the Viewport while it is in the top layer, and nothing resets it inline. Reset it in your CSS and place the Viewport yourself:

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

- The Viewport gets `popover="manual"` when its first toast is added and loses it after the last one leaves; the server HTML has none. While empty it stays rendered in place, so its live region is in the accessibility tree before the first toast is announced.
- It is shown again each time another popup joins the top layer while a toast is visible, so toasts stay above a Dialog or Popover written without its Portal; a focused toast keeps the focus. A popup opened from inside a toast stays above it.
- `F6`, the live region, the high-priority announcement and the toasts' `aria-hidden` and focus behavior are the same as with a Portal. A modal Dialog's `aria-hidden` leaves the Viewport readable.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Viewport in place; give it `position: fixed` and a `z-index` in your CSS.

## Animation

```css
.Root {
  transform: translateY(calc(var(--toast-index) * -15%));
}

.Root[data-expanded] {
  transform: translateY(var(--toast-offset-y));
}

@media (prefers-reduced-motion: no-preference) {
  .Root {
    transition:
      transform 400ms,
      opacity 400ms;
  }
}

.Root[data-starting-style],
.Root[data-ending-style] {
  opacity: 0;
}

.Root[data-swiping] {
  transform: translate(var(--toast-swipe-movement-x), var(--toast-swipe-movement-y));
  transition: none;
}
```

With reduced motion toasts appear, stack and leave without moving; swipes still follow the pointer.
