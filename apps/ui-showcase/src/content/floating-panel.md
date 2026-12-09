# FloatingPanel

## Intro

A window inside the page: a non-modal dialog the person moves by its title bar, resizes from its edges and corners, maximizes, minimizes and closes, while the page behind stays usable. It is built on Dialog: `Root`, `Trigger`, `Portal`, `Popup`, `Title`, `Description` and `Close` are Dialog's parts, with `modal` off and no close on a click outside.

`DragHandle` moves the panel with a pointer, `ResizeHandle` resizes it from its `position` with the opposite side anchored, and `Maximize` and `Minimize` are toggle buttons for the `stage`: `maximized` fills the `boundary`, `minimized` hides the `Body` and keeps the title bar. `position` and `size` (or `defaultPosition` and `defaultSize`) are CSS pixels from the boundary's top-left corner; without them the panel is centred and takes its content's size. Each change is reported through `onPositionChange`, `onSizeChange` and `onStageChange`, and the end of a drag or a key through `onPositionCommitted` and `onSizeCommitted`. The Popup carries its rect as `--panel-x`, `--panel-y`, `--panel-width` and `--panel-height`, and its place in the stack of open panels as `--panel-index` and `data-topmost`, so the panel used last can be drawn in front.

## Pattern

Dialog (non-modal)

## Keyboard

| Keys                                              | Does                                                                          | Part       | Test                                                                                                                                          |
| ------------------------------------------------- | ----------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown` | Moves the focused Popup by `step` (1 pixel), physically                       | Popup      | `../behavior-tests/src/floating-panel/FloatingPanel.test.tsx` "moves by 1 on $key and reports keyboard"                                       |
| `Shift` with an arrow                             | Moves it by `largeStep` (10 pixels)                                           | Popup      | `../behavior-tests/src/floating-panel/FloatingPanel.test.tsx` "moves by 10 on Shift+$key"                                                     |
| `Alt` with an arrow                               | Resizes it by `step`, the top-left corner anchored                            | Popup      | `../behavior-tests/src/floating-panel/FloatingPanel.test.tsx` "resizes by 1 on Alt+$key from the top-left anchor"                             |
| `Alt+Shift` with an arrow                         | Resizes it by `largeStep`                                                     | Popup      | `../behavior-tests/src/floating-panel/FloatingPanel.test.tsx` "resizes by 10 on Alt+Shift+arrows"                                             |
| `Escape`                                          | Closes the panel, from anywhere inside it                                     | Popup      | `../behavior-tests/src/floating-panel/FloatingPanel.test.tsx` "closes the panel with escape-key when focus is in the field"                   |
| `Escape`                                          | During a drag or a resize, puts the panel back where it was and keeps it open | DragHandle | `../behavior-tests/src/floating-panel/FloatingPanel.test.tsx` "restores the position from before the drag, reports escape-key and stays open" |
| `Tab`                                             | From the Trigger, moves to the Popup; from its last control, leaves the panel | Popup      | `../behavior-tests/src/floating-panel/FloatingPanel.test.tsx` "moves Tab from the last control in the Popup to the element after the Trigger" |
| `Shift+Tab`                                       | From the first control in the Popup, returns to the Popup                     | Popup      | `../behavior-tests/src/floating-panel/FloatingPanel.test.tsx` "returns Shift+Tab from the first control in the Popup to the Popup"            |
| `Enter`, `Space`                                  | Presses Maximize, Minimize or Close                                           | Maximize   | `../behavior-tests/src/floating-panel/FloatingPanel.test.tsx` "presses with Enter and Space"                                                  |

## Accessibility

| Part         | Sets                                                                                               | So that                                                                                  |
| ------------ | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Trigger      | `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls`                                         | a screen reader says the button opens a dialog and whether it is open                    |
| Popup        | `role="dialog"`, no `aria-modal`, `aria-labelledby` to Title and `aria-describedby` to Description | the panel is announced as a dialog with its heading, and the page behind stays reachable |
| Popup        | `tabindex="0"` while it can move or resize, `-1` otherwise                                         | the move and resize keys are reachable with `Shift+Tab` from the first control           |
| Maximize     | a `button` with `aria-pressed`, named "Maximize" (`labels`) when its content has no text           | the toggle says its state, and its name does not change with the stage                   |
| Minimize     | a `button` with `aria-pressed`, named "Minimize" (`labels`) when its content has no text           | the same for the minimized stage                                                         |
| Body         | `hidden` while minimized                                                                           | a minimized panel's content is neither shown nor read                                    |
| DragHandle   | no role and no focus, `touch-action: none` and `user-select: none`                                 | a drag neither scrolls the page nor selects text; the keys on the Popup do the same work |
| ResizeHandle | `aria-hidden="true"`, no focus                                                                     | a handle is not read; `Alt` with the arrow keys resizes the focused Popup                |

- Dragging alternative (WCAG 2.5.7): a draggable panel meets it only with buttons that move it, such as the `move` example's corners and nudges over a controlled `position`; Maximize, Minimize and Close already work with one press.
- Placement (WCAG 2.4.11): open the panel where it does not cover its Trigger or the control after it, and keep it narrower than 320 pixels or let it clamp to the viewport.
- Targets (WCAG 2.5.8): give Maximize, Minimize and Close at least 24 by 24 pixels, and edge handles a hit area of at least 8 pixels with a resize cursor.
- Render the Title first in the DOM, make the Body the scroll container, and list the keys in the Description when people need them.
- Screen readers: how VoiceOver, NVDA and JAWS read the panel and the toggles has not been tested by hand.

## Focus order

1. Opening moves focus to the Popup itself, so the arrow keys move it at once, or to `initialFocus`.
2. Focus is not trapped: `Tab` goes from the Trigger to the Popup and from its last control to the element after the Trigger.
3. A press on the DragHandle focuses the Popup only when focus is outside it; minimizing moves focus out of the hidden Body to the Popup.
4. Closing returns focus to the Trigger, or to `finalFocus`.

## Or something else

| Component            | Pick it when                                                                          |
| -------------------- | ------------------------------------------------------------------------------------- |
| [Dialog](dialog)     | the content needs an answer before the page is used again, and does not move          |
| [Drawer](drawer)     | the panel slides from an edge and stays docked to it                                  |
| [Popover](popover)   | the content belongs to one control and stays next to it                               |
| [Splitter](splitter) | the panes share the page side by side and are resized against each other, not floated |

## Examples

| Example | How                                                                                                                        |
| ------- | -------------------------------------------------------------------------------------------------------------------------- |
| `hero`  | A layers panel with Minimize, Maximize and Close in the title bar, a scrolling Body and a grip in the bottom-right corner. |
| `move`  | `position` and `size` are controlled; buttons in the Body move the panel to a corner or by 10 pixels, without a drag.      |

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .Popup {
    transition: opacity 150ms;
  }
}

.Popup[data-starting-style],
.Popup[data-ending-style] {
  opacity: 0;
}

.Popup {
  z-index: calc(50 + var(--panel-index));
}
```

The panel's place is written as `left` and `top` and its size as `width` and `height`, never as a `transform`, so an open or close animation can use `transform` freely. Avoid transitions on `left`, `top`, `width` and `height`: they would lag behind the pointer during a drag.
