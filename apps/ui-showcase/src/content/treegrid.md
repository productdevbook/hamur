# Treegrid

## Intro

A table whose rows form a hierarchy: a file manager's list view, a budget with sub-items, an inbox with threads. Each row is an item of a tree (it has a level, a position among its siblings, and opens or closes to show its children) and a row of a table (it has cells under column headers, and some cells hold controls). `Root` renders the `table` with `role="treegrid"`; `Caption`, `Header`, `Body` and `Footer` its sections; `Row`, `ColumnHeader`, `RowHeader` and `Cell` its rows and cells.

The hierarchy is data, because a table row cannot hold another row. `items` and `getItemChildren` give the tree: `getItemChildren(item)` returns an array of children, `null` for a parent whose children are not loaded yet, or `undefined` for a leaf. `Body` calls its function child for each visible row, in order, and the app renders a `Row` with that `row`; collapsed rows are not in the document. Level, position and size are written on every body row from the model, so they are right on the server and for rows that are not mounted. `RowHeader` sets `--treegrid-row-level` for the indentation, and holds a `RowToggle` and, when rows are selectable, a `RowCheckbox`.

`expanded`, `defaultExpanded` and `onExpandedChange` hold the open rows. A press on `RowToggle`, `ArrowRight`, `ArrowLeft` and `*` open and close rows; `expandOnPress` makes a press on the row do it too. `loadChildren(item, { signal })` loads the children of a parent whose `getItemChildren` is `null` when it first opens: the row carries `aria-busy` and `data-loading`, the load is aborted when the row closes, a parent that loads nothing becomes a leaf, and a failure goes to `onLoadChildrenError` and the status region.

With `selectable` rows can be selected, `multiple` for several, with `value`, `defaultValue` and `onValueChange`; a `SelectAllCheckbox` in a header selects all. With `cascade` a `RowCheckbox` checks a parent's descendants too and shows mixed while some of them are checked; a row is `aria-selected` only when fully checked, and `cascadeValue` chooses which checked items the value holds. The table holds the sort only, as Data Table does: a `SortTrigger` reports the next sort in `onSortChange` and the app orders its items. For thousands of rows, `virtualized` lets the app render only the rows in view, each with its `index`; `onRowHighlighted` asks it to scroll an unmounted row in.

Rows carry `data-expanded`, `data-leaf`, `data-level`, `data-selected`, `data-disabled`, `data-highlighted`, `data-loading` and `data-load-error`; cells repeat the selected, disabled and highlighted ones. The root sets `data-selectable`, `data-multiple`, `data-disabled`, `data-sorted` and `data-empty`, and `Empty` is a row shown while there are no items.

## Pattern

Treegrid, a grid whose rows nest

## Keyboard

| Keys                           | Does                                                                                      | Part | Test                                                                                                                                |
| ------------------------------ | ----------------------------------------------------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `Tab`                          | Enters the treegrid on its one tab stop and leaves it from the next press                 | Root | `../behavior-tests/src/treegrid/Treegrid.test.tsx` "Tab enters on the tab stop and leaves the treegrid"                             |
| `ArrowDown`, `ArrowUp`         | On a row, moves to the next or previous visible row; on a cell, to the same column        | Row  | `../behavior-tests/src/treegrid/Treegrid.test.tsx` "Down and Up move between visible rows, with no wrap"                            |
| `ArrowRight`                   | On a collapsed parent, opens it (loading first if needed); then moves to the first cell   | Row  | `../behavior-tests/src/treegrid/Treegrid.test.tsx` "Right expands a collapsed parent, then moves to the first cell"                 |
| `ArrowLeft`                    | On an open row, closes it; on a closed or leaf row, moves to its parent                   | Row  | `../behavior-tests/src/treegrid/Treegrid.test.tsx` "Left collapses an expanded row, then moves to the parent row"                   |
| `ArrowRight`, `ArrowLeft`      | On a cell, moves along the row; from the first cell, back to the row                      | Cell | `../behavior-tests/src/treegrid/Treegrid.test.tsx` "Right and Left move along the row; Left from the first cell goes to the row"    |
| `Home`, `End`                  | On a row, moves to the first or last row; on a cell, to the first or last cell of the row | Root | `../behavior-tests/src/treegrid/Treegrid.test.tsx` "Home and End go to the first and last row"                                      |
| `Enter`                        | Runs the row's `onAction`, else opens or closes a parent                                  | Row  | `../behavior-tests/src/treegrid/Treegrid.test.tsx` "Enter runs the row onAction, else toggles a parent"                             |
| `Enter`, `F2`                  | On a cell with controls, moves to its first one; `F2` and `Escape` return                 | Cell | `../behavior-tests/src/treegrid/Treegrid.test.tsx` "Enter on a cell with controls enters them; F2 and Escape come back"             |
| `Space`                        | Toggles the focused row's selection; selection never follows focus                        | Row  | `../behavior-tests/src/treegrid/Treegrid.test.tsx` "Space toggles the row; selection never follows focus"                           |
| `Shift+ArrowDown`, `Control+A` | With `multiple`, extends the selection from the anchor, or selects every row              | Root | `../behavior-tests/src/treegrid/Treegrid.test.tsx` "Shift+Down extends the selection and Ctrl+A selects every row"                  |
| `*`                            | Opens every sibling of the focused row                                                    | Row  | `../behavior-tests/src/treegrid/Treegrid.test.tsx` "* expands every sibling of the focused row"                                     |
| Characters                     | Move to the next row whose name starts with the typed text                                | Row  | `../behavior-tests/src/treegrid/Treegrid.test.tsx` "typeahead moves to the next row whose name starts with the typed text"          |
| `Tab`, `Shift+Tab`             | From a row or cell, walk its controls and then leave; back through them to the row        | Cell | `../behavior-tests/src/treegrid/Treegrid.test.tsx` "Tab from a row goes to its controls, then out; Shift+Tab comes back to the row" |

`ArrowRight` and `ArrowLeft` swap in right-to-left text. A disabled row takes focus and moves like any other, and does not open, select or act.

## Accessibility

| Part              | Sets                                                                                                                           | So that                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| Root              | the native `table`, `role="treegrid"`, `aria-multiselectable` with `multiple`, `aria-rowcount` when virtualized                | the widget is read as a treegrid; a development build warns without a name                      |
| Caption           | the native `caption`, which names the table; an `aria-label` on Root wins over it                                              | the treegrid is announced by its name when a reader enters it                                   |
| Row               | `aria-level`, `aria-posinset`, `aria-setsize` on every body row; `aria-expanded` on parents only; `aria-selected`; `aria-busy` | a reader announces where the row is in the tree, and a leaf is never called collapsed           |
| ColumnHeader      | `columnheader`, `aria-sort` on the sorted header only                                                                          | the sort is read from the header, not from the indicator                                        |
| RowHeader         | `rowheader` and `--treegrid-row-level`                                                                                         | moving down a column reads which row each cell belongs to                                       |
| RowToggle         | `aria-hidden="true"`, `data-expanded`, `data-leaf`, `data-loading`, not a tab stop                                             | the arrow keys are the way to open a row with assistive technology; the toggle is for a pointer |
| RowCheckbox       | `role="checkbox"`, `aria-checked` true, false or mixed under `cascade`                                                         | the state of a parent whose descendants are partly checked is not lost                          |
| SelectAllCheckbox | `role="checkbox"`, named "Select all", `aria-checked="mixed"` while some rows are selected                                     | the header checkbox tells whether all, some or no rows are selected                             |
| Root              | one polite `role="status"` region next to the table, always mounted                                                            | sorts, loads, empty parents and select-all are announced                                        |

- Labels: "Select", "Select all" and the announcements come from `labels`, so a translated app passes its own.
- Focus: one Tab stop, on the last focused row or cell, else the first selected row, else the first row; rows take focus before their cells. Closing a row that holds focus moves it to the nearest open ancestor.
- Target size: the examples draw rows 36 CSS px high and checkboxes with a 24 px target, the 24 px of WCAG 2.5.8.
- Screen readers: the roles and states are those of the WAI-ARIA treegrid pattern; how VoiceOver, NVDA and JAWS read the level, position and expanded state of a row, and the status announcements, has not been tested by hand.
- Server rendering: the rows, levels, positions, sizes, expanded states and the tab stop are rendered on the server; a parent whose children are not loaded renders collapsed.

## Focus order

1. The treegrid is one Tab stop, on a row. `Tab` leaves it; `Shift+Tab` from a row leaves it the other way.
2. Inside, the arrow keys move between rows and, with `ArrowRight` on an open row, into its cells; `ArrowLeft` returns to the row.
3. A cell with controls is entered with `Enter` or `F2`; `Tab` walks its controls and then leaves the treegrid, and `Escape` or `F2` returns to the cell.

## Or something else

| Component                | Pick it when                                               |
| ------------------------ | ---------------------------------------------------------- |
| [Tree](tree)             | the items are one label each, with no columns              |
| [Data Table](data-table) | the rows do not nest                                       |
| [Grid List](grid-list)   | the rows have one cell each, a title and their own buttons |

## Examples

| Example      | How                                                                                                                                                                                             |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`       | Project files with Name, Size and Modified: nested folders, `docs` loaded when it first opens, `selectable`, `multiple` and `cascade` with a `RowCheckbox` per row and a `SelectAllCheckbox`.   |
| `controlled` | `expanded` and `onExpandedChange` hold the open folders in the app: Expand all and Collapse all set them, a toggle or an arrow key reports the new list, and a readout counts the open folders. |

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .RowToggle svg {
    transition: transform 150ms;
  }

  .CheckboxIndicator {
    transition: opacity 100ms;
  }
}

.RowToggle[data-expanded] svg {
  transform: rotate(90deg);
}

.CheckboxIndicator[data-starting-style],
.CheckboxIndicator[data-ending-style] {
  opacity: 0;
}
```

With reduced motion there is no transition: the toggle turns and the check appears at once. Rows are added and removed without animation, so a closed row's children do not collapse by height.
