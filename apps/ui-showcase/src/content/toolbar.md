# Toolbar

## Intro

A container for grouping a set of buttons and controls. The toolbar is one tab stop, and arrow keys move between its buttons, links, inputs and the triggers of other components.

## Pattern

Toolbar

## Keyboard

| Keys                      | Does                                                                                                          | Part   | Test                                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------- |
| `ArrowRight`, `ArrowLeft` | Moves focus to the next or previous item (`ArrowDown` and `ArrowUp` when vertical; reversed in right-to-left) | Root   | `src/toolbar/root/ToolbarRoot.test.tsx` "$direction, orientation: $orientation"                                     |
| `ArrowRight`              | Stops at the last item while `loopFocus` is off                                                               | Root   | `src/toolbar/root/ToolbarRoot.test.tsx` "does not wrap focus when loopFocus is false"                               |
| `Enter`                   | Activates a Button, also when it renders an element other than `<button>`                                     | Button | `src/toolbar/button/ToolbarButton.test.tsx` "custom element: dispatches real clicks from Enter keyboard activation" |

## Accessibility

| Part      | Sets                                                                           | So that                                                             |
| --------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| Root      | `role="toolbar"`, `aria-orientation`                                           | a screen reader announces a toolbar and which arrow keys move in it |
| Group     | `role="group"`                                                                 | related items are read as a set; name it with `aria-label`          |
| Separator | `role="separator"`, with the opposite `orientation` to Root                    | the break between groups is announced                               |
| Button    | stays focusable while disabled, since `focusableWhenDisabled` is on by default | arrow keys keep a steady path through the toolbar                   |
| Input     | `focusableWhenDisabled` is on by default too                                   | a disabled input keeps its place in the arrow-key order             |

## Focus order

1. The toolbar is one tab stop.
2. Arrow keys move through Button, Link and Input items and through other components' triggers placed in it; with `loopFocus` they wrap at the ends.
3. Use one Input at most, as the last item: in a horizontal toolbar, the left and right arrows also move the text cursor.

## Or something else

Pick by what the controls do together.

| Component                   | Pick it when                        |
| --------------------------- | ----------------------------------- |
| [Menubar](menubar)          | every item opens a menu             |
| [ToggleGroup](toggle-group) | the buttons share one pressed value |
| [Tabs](tabs)                | the buttons switch between panels   |

## Examples

| Example    | How                                                                                                                                                                                            |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`     | A spreadsheet-style toolbar with a ToggleGroup, a Group of format buttons, a Select, Separators and a Link.                                                                                    |
| `vertical` | `orientation="vertical"` on a tool palette: `ArrowDown` and `ArrowUp` move and loop, `ArrowRight` and `ArrowLeft` stay, the Separator turns horizontal, and the toolbar is still one tab stop. |
| `menu`     | An Insert button that is a Toolbar Button rendering a Menu trigger: it is in the arrow-key order and the one tab stop, and `Escape` or a choice returns focus to it.                           |

## Animation

Toolbar has no open or close state to animate; style `data-disabled`, `data-focusable` and `data-orientation` directly.
