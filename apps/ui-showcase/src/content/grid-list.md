# GridList

## Intro

A list of rows that each hold their own buttons, links or fields, such as files with Share and Delete, people with a menu, or cards in a gallery. Each `Item` is a row with exactly one cell, `ItemContent`, which holds its `ItemText`, an optional `ItemDescription` and the row's controls. The arrow keys move from row to row; `ArrowRight`, `Tab` or `F2` move into the focused row's controls, and `Escape` or `ArrowLeft` from the first control return to the row. The whole list is one Tab stop, and the controls of the other rows stay out of the Tab sequence.

Selection is off until `selectable`: then a press, `Space` or `Enter` selects a row, `multiple` toggles rows and adds `Shift` ranges and `Control+A`, and `ItemIndicator` shows the state. An `Item` with `onAction` runs it on `Enter`, and on a press when the row does not select (or with `selectOnPress={false}`). `layout="grid"` wraps the rows into columns measured from the rendered rows; `orientation="horizontal"` lays one line across. With `allowMove` rows move by dragging, from their `ItemHandle` when they have one, or with `Control+X` and `Control+V`; `canMove` refuses a move and `onItemMove` hands the app the move to apply to its data. For thousands of rows, `items` and `virtualized` let the app render only the rows in view, each with its `index`.

Rows carry `data-selected`, `data-highlighted` (focus is on the row or inside it), `data-disabled`, `data-moving`, `data-dragging` and, while a move hovers them, `data-drop-target` (`before` or `after`); `ItemContent` repeats them. The root sets `data-layout`, `data-orientation`, `data-multiple`, `data-selectable`, `data-empty` and `data-moving`. `Group` and `GroupLabel` head a set of rows, and `Empty` shows while there are none.

## Pattern

Grid with one cell per row and roving focus

## Keyboard

| Keys                               | Does                                                                                                  | Part | Test                                                                                                                                                   |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ArrowDown`, `ArrowUp`             | Moves focus to the next or previous row, disabled rows included                                       | Root | `../behavior-tests/src/grid-list/GridList.test.tsx` "Down and Up move between rows"                                                                    |
| `ArrowRight`, `ArrowLeft`          | Moves into the row's controls and through them; `ArrowLeft` from the first control returns to the row | Item | `../behavior-tests/src/grid-list/GridList.test.tsx` "Left moves to the previous control, and from the first control to the row"                        |
| `Home`, `End`                      | Moves focus to the first or last row; in the wrapped layout, the first or last card of the line       | Root | `../behavior-tests/src/grid-list/GridList.test.tsx` "Home and End go to the ends of the visual line"                                                   |
| `PageDown`, `PageUp`               | Moves focus ten rows and stops at the ends                                                            | Root | `../behavior-tests/src/grid-list/GridList.test.tsx` "Page Down and Page Up move ten rows and clamp at the ends"                                        |
| `Tab`, `Shift+Tab`                 | Moves through the focused row's controls, then out of the list                                        | Item | `../behavior-tests/src/grid-list/GridList.test.tsx` "Tab from the last control of a row leaves the list"                                               |
| `F2`                               | Moves from the row to its first control and back                                                      | Item | `../behavior-tests/src/grid-list/GridList.test.tsx` "F2 moves from the row to its first control and back"                                              |
| `Escape`                           | From a control, returns to its row; on a row, cancels a move in progress                              | Item | `../behavior-tests/src/grid-list/GridList.test.tsx` "Escape from a control focuses its row"                                                            |
| Characters                         | Moves focus to the next row whose text starts with what was typed                                     | Root | `../behavior-tests/src/grid-list/GridList.test.tsx` "focuses the next row whose text starts with the typed characters"                                 |
| `Enter`                            | Runs the row's `onAction`; without one, selects the row                                               | Item | `../behavior-tests/src/grid-list/GridList.test.tsx` "Enter runs onAction instead of selecting, with the keyboard reason"                               |
| `Space`                            | Selects the focused row; with `multiple`, toggles it                                                  | Item | `../behavior-tests/src/grid-list/GridList.test.tsx` "Space selects a row, with the keyboard reason"                                                    |
| `Shift+ArrowDown`, `Shift+ArrowUp` | With `multiple`, extends the selection from the anchor                                                | Root | `../behavior-tests/src/grid-list/GridList.test.tsx` "Shift+Down extends the range and Shift+Up shrinks it back"                                        |
| `Control+A`, `Meta+A`              | With `multiple`, selects every enabled row, or clears them when all are selected                      | Root | `../behavior-tests/src/grid-list/GridList.test.tsx` "$modifier+A selects every enabled row and clears them when all are selected"                      |
| `Control+X`, `Control+V`           | With `allowMove`, takes the row and puts it before the focused row going up, after it going down      | Item | `../behavior-tests/src/grid-list/GridList.test.tsx` "$modifier+X then $modifier+V moves a row before the focused row going up and after it going down" |

## Accessibility

| Part          | Sets                                                                                                                                                                           | So that                                                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Root          | `role="grid"`, `aria-multiselectable` with `multiple`, `aria-disabled`, `aria-rowcount` when virtualized, never `aria-orientation`; named by `aria-label` or `aria-labelledby` | the list is read as one widget with its name; a development build warns without one                                        |
| Item          | `role="row"`, named by its `ItemText` (`aria-labelledby`) and described by its `ItemDescription` (`aria-describedby`); `aria-rowindex` when virtualized                        | a row is read as "Report.pdf", not as the text of its buttons, and says where it is when its neighbours are not mounted    |
| Item          | `aria-selected` (`true` or `false`) on a selectable row only, `aria-disabled` on a disabled row                                                                                | a list without selection says nothing about it; a disabled row keeps focus and is read as unavailable                      |
| ItemContent   | `role="gridcell"`, the row's only element child                                                                                                                                | the row's controls keep their own roles inside one cell                                                                    |
| ItemIndicator | `aria-hidden`, never focusable                                                                                                                                                 | the check is for sight; the row's state says it                                                                            |
| ItemHandle    | `aria-hidden`, never focusable                                                                                                                                                 | the drag handle is for the pointer; `Control+X` and `Control+V` move from the keyboard                                     |
| Group         | `role="rowgroup"`, labelled by its `GroupLabel`, which is `aria-hidden`                                                                                                        | the rows are read under their heading once                                                                                 |
| Root          | one polite `role="status"` region next to the list, always mounted                                                                                                             | selecting, ranges, `Control+A` and moves are announced, since readers do not announce `aria-selected` changes on grid rows |

- Focus: one Tab stop on the last focused row, else the first selected one, else the first; focus on a control inside a row makes that row the stop. Removing the focused row moves focus to the next one, else the previous one.
- Controls: only the focused row's controls are in the Tab sequence; `Enter` and `Space` on a control are the control's, never the row's.
- Moves: a drag is a pointer gesture; `Control+X` and `Control+V` move the same rows from the keyboard (WCAG 2.5.7), and `data-drop-target` draws where they land.
- Target size: the examples draw rows 48 CSS px high and their buttons 28 px, past the 24 px of WCAG 2.5.8.
- Screen readers: the roles and states are those of the WAI-ARIA grid pattern with the row as the focus target; how VoiceOver, NVDA, JAWS and TalkBack read a virtualized grid list and the move announcements has not been tested by hand.
- Server rendering: the rows, the selected row's tab stop and the empty status region are rendered on the server.

## Focus order

1. The list is one Tab stop: the last focused row, or the first selected one, or the first row. Nothing takes focus on mount; `Shift+Tab` into the list lands on the row, not on the last row's button.
2. Inside, the arrow keys, `Home`, `End`, the page keys and typeahead move between rows; `Tab` from a row walks its controls, then leaves the list.
3. `Escape` or `F2` from a control returns to its row; removing the focused row moves focus to the next row, else the previous one.

## Or something else

| Component          | Pick it when                                                    |
| ------------------ | --------------------------------------------------------------- |
| [Listbox](listbox) | the rows are plain options with no buttons or links inside them |
| [Tree](tree)       | the rows nest and parents open and close                        |
| [Menu](menu)       | the rows are actions in a popup                                 |
| [Toolbar](toolbar) | a few controls sit in one line and none of them is a row        |

## Examples

| Example       | How                                                                                                                                                   |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`        | Files with a description, Share and Delete in each row: a press selects a row, `Enter` opens it, and Delete removes it while focus stays in the list. |
| `multiple`    | `multiple` with a checkbox per row: Alan Turing is disabled, so `Control+A` and ranges skip him; the selected values are listed below.                |
| `layout`      | `layout="grid"`: eight album cards in as many columns as fit, `ArrowDown` keeping the column and `Home` and `End` the line.                           |
| `move`        | `allowMove` with an `ItemHandle` per row: drag by the handle, or `Control+X` and `Control+V`; `onItemMove` reorders the playlist.                     |
| `virtualized` | 1,000 rows as `items`, `virtualized`, with fewer than 30 rows mounted; `Home`, `End` and the page keys reach rows that are not mounted.               |

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .ItemIndicator {
    transition:
      opacity 100ms,
      transform 100ms;
  }
}

.ItemIndicator[data-starting-style],
.ItemIndicator[data-ending-style] {
  opacity: 0;
  transform: scale(0.8);
}
```

With reduced motion there is no transition, and the check appears and goes at once: Base UI waits only for animations that run. A moving row is styled by `data-moving` and `data-dragging`, which come and go with the move, not by a transition.
