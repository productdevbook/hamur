# Splitter

## Intro

Panels side by side, or stacked, with a `Separator` between each pair that resizes the two around it. The `Root` is a flex container and each `Panel` gets its size as inline `flex-grow`, so the server renders the final layout from props alone and nothing moves when the page hydrates. `value` holds each panel's size in percent of the space the panels share, keyed by the panel's own `value` (a generated key when it has none), and the sizes sum to 100. `onValueChange` reports every change with its reason (`keyboard`, `drag`, `pointer` for a double-click, `imperative-action`, `missing` and `initial` when a panel leaves or comes back, `container-resize`), on every move of a drag; `onValueCommitted` fires once a change is done (the pointer released, a key pressed, a double-click, an `actionsRef` call), which is when an app saves a layout. The sizes are percentages; `eventDetails.getSizeInPixels(panel)` gives the same panel in px (`null` before the first measurement), which a `defaultSize` such as `"320px"` takes back.

A panel starts at its entry in `value`, else in `defaultValue`, else at its `defaultSize`, else at an even share of what is left. `minSize`, `maxSize`, `defaultSize` and `collapsedSize` take a number in percent or a string with `%`, `px`, `rem`, `em`, `vw` or `vh`, and so do the Root's `step` and `largeStep`: `step="10px"` moves a line by the same distance in a narrow window and a wide one. With a unit other than percent, `aria-valuenow` is a whole percent. A `collapsible` panel shrunk past its `collapseThreshold` snaps to its `collapsedSize` (`data-collapsed`); collapsed to 0 it is inert, so Tab skips what it holds, and collapsed to a rail it stays usable. `resizeBehavior="preserve-pixel-size"` keeps a panel's pixel width when the container resizes. A `Separator` moves its `primaryPanel` (the one before it, or the one after it with `primaryPanel="after"`) and takes its name from that panel's `aria-label` or `aria-labelledby`. `actionsRef` gives `resize`, `collapse`, `expand` and `reset` for buttons of the app's own, such as a toolbar's sidebar toggle. A `Panel` may hold another `Root`.

## Pattern

Window Splitter (the APG pattern)

## Keyboard

| Keys                                  | Does                                                                                   | Part      | Test                                                                                                                                                |
| ------------------------------------- | -------------------------------------------------------------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ArrowLeft`, `ArrowRight`             | Move the line left or right by `step`, 1% by default                                   | Separator | `../behavior-tests/src/splitter/SplitterKeyboard.test.tsx` "moves the line with $name in a horizontal Root"                                         |
| `Shift+ArrowLeft`, `Shift+ArrowRight` | Move the line by `largeStep`, 10% by default                                           | Separator | `../behavior-tests/src/splitter/SplitterKeyboard.test.tsx` "moves the line with $name in a horizontal Root"                                         |
| `ArrowUp`, `ArrowDown`                | Move the line up or down when `orientation` is vertical; in a horizontal Root, nothing | Separator | `../behavior-tests/src/splitter/SplitterKeyboard.test.tsx` "moves the line with $name in a vertical Root"                                           |
| `ArrowLeft`, `ArrowRight`             | Still move the line left and right in a right-to-left layout                           | Separator | `../behavior-tests/src/splitter/SplitterKeyboard.test.tsx` "in RTL, $name"                                                                          |
| `PageUp`, `PageDown`                  | Grow or shrink the primary panel by `largeStep`                                        | Separator | `../behavior-tests/src/splitter/SplitterKeyboard.test.tsx` "Page Up grows the primary panel by largeStep"                                           |
| `Home`, `End`                         | Shrink or grow the primary panel as far as every panel's limits allow                  | Separator | `../behavior-tests/src/splitter/SplitterKeyboard.test.tsx` "moves the primary panel with $name"                                                     |
| `Enter`                               | Collapses a collapsible primary panel, and restores its size on a second press         | Separator | `../behavior-tests/src/splitter/SplitterKeyboard.test.tsx` "Enter collapses a collapsible primary panel and Enter again restores its previous size" |
| `Tab`                                 | Skips the content of a panel collapsed to 0                                            | Panel     | `../behavior-tests/src/splitter/SplitterLayout.test.tsx` "Tab skips the content of a panel collapsed to 0"                                          |

## Accessibility

| Part      | Sets                                                                                                                                                          | So that                                                                       |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Separator | `role="separator"` with `tabindex="0"`, `aria-valuenow`, `aria-valuemin` and `aria-valuemax` of its primary panel, in the range every panel's limits leave it | a reader hears the panel's size and how far it can go                         |
| Separator | `aria-orientation` of the line: `vertical` in a horizontal Root, `horizontal` in a vertical one; `data-orientation` the same                                  | the arrows a reader is told to use are the ones that move it                  |
| Separator | `aria-valuetext` "35%" (from `getAriaValueText` when given, in the Root's `locale`), `aria-controls` the primary panel's `id`                                 | the value is said as a percentage and the separator points at what it resizes |
| Separator | its own `aria-label` or `aria-labelledby`, else the primary panel's; a development warning when neither has one                                               | each line has a name                                                          |
| Separator | focusable on the server with the size of the panel before it; the limits of the panels after it and px limits apply once hydrated; static when `disabled`   | a keyboard or screen reader user reaches the line before the page hydrates    |
| Panel     | `inert` while collapsed to 0; a rail with a `collapsedSize` above 0 stays usable                                                                              | Tab, find and a screen reader skip what is not shown                          |
| Panel     | no role and no `aria-disabled`; the app makes a pane a landmark with `render` (a `nav`, a `main`)                                                             | the layout adds no landmark of its own                                        |
| Root      | no role and no ARIA; `data-dragging` while a line is dragged, with `user-select: none` inline                                                                 | the layout is not announced, and a drag does not select text                  |

- Dragging (WCAG 2.5.7): every drag has a keyboard equivalent, and a double-click collapses and restores a collapsible panel; the collapsible example's Sidebar button calls `actionsRef`. A layout that only resizes by drag and keys needs such a button for the criterion.
- Target size (WCAG 2.5.8): the examples draw a 1 px line and widen the separator's hit area with a pseudo-element to 9 px, and to 25 px on a coarse pointer.
- Reflow and resize: sizes are percentages, so the layout follows its container; px limits are kept as the container shrinks and the requested sizes come back when it grows.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack speak a focusable separator and whether their adjust gestures move it have not been tested by hand.

## Focus order

1. In document order: a panel's content, then the separator after it, then the next panel's content. Nothing takes focus on mount.
2. A press on a separator focuses it without a focus ring, and focus stays there after the drag, so the arrows can refine what the pointer did.
3. The content of a panel collapsed to 0 is skipped until the panel is restored.
4. In nested splitters each separator moves only its own Root's panels.

## Or something else

| Component                  | Pick it when                                             |
| -------------------------- | -------------------------------------------------------- |
| [Scroll Area](scroll-area) | the content only needs to scroll inside a fixed box      |
| [Collapsible](collapsible) | a section only opens and closes, with no size in between |
| [Separator](separator)     | the line only divides content and nothing is resized     |

## Examples

| Example       | How                                                                                                                                                                  |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`        | Two panels side by side, Files at a `defaultSize` of 35 and Editor taking the rest, each with a `minSize`.                                                           |
| `vertical`    | `orientation` vertical: Editor above Terminal, and the line moves with the up and down arrows.                                                                       |
| `three`       | Three panels with `minSize` and `maxSize`, named by the headings inside them, so each line reports its own panel's range.                                            |
| `collapsible` | A `collapsible` sidebar that collapses to a 14% rail of icons with a `flex-grow` transition, from Enter, a double-click or a Sidebar button that calls `actionsRef`. |
| `nested`      | A vertical Root inside a panel of a horizontal one.                                                                                                                  |
| `pixel`       | A sidebar at 140 px between 100 and 200 px with `resizeBehavior` set to keep its width and a `step` of 10 px; the box resizes from its corner.                       |
| `controlled`  | `value` in the example's state: `onValueChange` writes it and its reason, and three buttons outside set it.                                                          |
| `persist`     | `onValueCommitted` writes the layout to a cookie that `defaultValue` reads on the next load; an app reads it on the server.                                          |

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .splitter-collapsible > .splitter-panel {
    transition: flex-grow 0.2s;
  }
  .splitter-collapsible[data-dragging] > .splitter-panel {
    transition: none;
  }
}
```

Enter, a double-click and `actionsRef` set the new sizes at once, so a transition on `flex-grow` animates them; it is turned off under `data-dragging`, where the panels follow the pointer.
