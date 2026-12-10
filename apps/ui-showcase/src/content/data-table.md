# DataTable

## Intro

A native table of rows and columns that can sort, select rows and, in grid mode, move focus from cell to cell. `Root` renders the `table`; `Caption`, `Header`, `Body` and `Footer` its sections; `Row`, `ColumnHeader`, `RowHeader` and `Cell` its rows and cells. The table holds the state, never the data: a `SortTrigger` in a `ColumnHeader` reports the next sort in `onSortChange`, the sorted header carries `aria-sort`, and the app orders its own rows. A `SortIndicator` shows the direction.

In table mode, the default, the table is read as a table and every control inside it is its own Tab stop. With `selectable` a `RowCheckbox` in each row and a `SelectAllCheckbox` in the header select rows (`multiple` for several, `Shift` for a range); the row's value is the one given to `Row`. With `grid` the table becomes one widget: the arrow keys move between cells, a cell with one button or link focuses that control, a cell with several is entered with `Enter` or `F2`, `Space` selects the focused row, and a row with `onAction` runs it on `Enter`. For thousands of rows, `rows` and `virtualized` let the app render only the rows in view, each with its `index`; `onRowHighlighted` asks it to scroll an unmounted row in.

Rows carry `data-selected`, `data-disabled` and, in grid mode, `data-highlighted` while focus is in them; cells repeat them. Headers with a trigger carry `data-sortable`, and the sorted header, its trigger and its indicator `data-sort-direction`. The root sets `data-grid`, `data-selectable`, `data-multiple`, `data-disabled`, `data-sorted` and `data-empty`, and `Empty` is a row shown while the body has no others.

## Pattern

Table, or a grid with cell focus

## Keyboard

| Keys                               | Does                                                                                          | Part        | Test                                                                                                                                |
| ---------------------------------- | --------------------------------------------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space`                   | Sorts by the column: its first direction, then the other, then none                           | SortTrigger | `../behavior-tests/src/data-table/DataTable.test.tsx` "sorts with $key on a SortTrigger in table mode"                              |
| `Space`                            | In table mode, toggles the focused row checkbox                                               | RowCheckbox | `../behavior-tests/src/data-table/DataTable.test.tsx` "Space toggles a focused RowCheckbox"                                         |
| `Shift+Space`                      | On a row checkbox, selects the range from the anchor                                          | RowCheckbox | `../behavior-tests/src/data-table/DataTable.test.tsx` "Shift+Space on a RowCheckbox selects the range from the anchor"              |
| `Tab`                              | In grid mode, enters the table on its one tab stop                                            | Root        | `../behavior-tests/src/data-table/DataTable.test.tsx` "Tab into the grid lands on the tab stop"                                     |
| `ArrowRight`, `ArrowLeft`          | In grid mode, moves to the next or previous cell and stops at the edges                       | Root        | `../behavior-tests/src/data-table/DataTable.test.tsx` "Right and Left move between cells and stop at the edges"                     |
| `ArrowDown`, `ArrowUp`             | Moves to the cell below or above in the same column, header and footer included               | Root        | `../behavior-tests/src/data-table/DataTable.test.tsx` "Down and Up move between rows in the same column and stop at the edges"      |
| `Home`, `End`                      | Moves to the first or last cell of the row                                                    | Root        | `../behavior-tests/src/data-table/DataTable.test.tsx` "Home and End go to the row's ends"                                           |
| `Control+Home`, `Control+End`      | Moves to the first or last cell of the table, mounted or not                                  | Root        | `../behavior-tests/src/data-table/DataTable.test.tsx` "Ctrl+Home and Ctrl+End go to the first and the last cell"                    |
| `PageDown`, `PageUp`               | Moves ten rows in the same column and stops at the ends                                       | Root        | `../behavior-tests/src/data-table/DataTable.test.tsx` "Page Down and Page Up move ten rows in the same column and clamp"            |
| `Enter`, `F2`                      | On a cell with several controls, moves to its first one; `F2` returns                         | Cell        | `../behavior-tests/src/data-table/DataTable.test.tsx` "F2 moves from the cell to its first control and back"                        |
| `Escape`                           | From a control, returns to its cell                                                           | Cell        | `../behavior-tests/src/data-table/DataTable.test.tsx` "Escape from a control focuses its cell"                                      |
| `Enter`                            | On a cell without controls, runs the row's `onAction`                                         | Row         | `../behavior-tests/src/data-table/DataTable.test.tsx` "Enter on a cell without controls runs onAction, with the keyboard reason"    |
| `Space`                            | In grid mode, toggles the focused row                                                         | Row         | `../behavior-tests/src/data-table/DataTable.test.tsx` "Space toggles the focused row"                                               |
| `Shift+ArrowDown`, `Shift+ArrowUp` | With `multiple`, extends the selection from the anchor                                        | Root        | `../behavior-tests/src/data-table/DataTable.test.tsx` "Shift+Down extends the range and Shift+Up shrinks it back"                   |
| `Control+A`, `Meta+A`              | With `multiple` in grid mode, selects every enabled row, or clears them when all are selected | Root        | `../behavior-tests/src/data-table/DataTable.test.tsx` "$modifier+A selects every enabled row and clears them when all are selected" |

## Accessibility

| Part              | Sets                                                                                                                                 | So that                                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Root              | the native `table`, `role="grid"` with `grid`, `aria-multiselectable` with `multiple` in grid mode, `aria-rowcount` when virtualized | a table is read as a table, and a grid as one widget; a development build warns without a name                   |
| Caption           | the native `caption`, which names the table; an `aria-label` on Root wins over it                                                    | the table is announced by its name when a reader enters it                                                       |
| ColumnHeader      | `columnheader`, `aria-sort` on the sorted header only, never `"none"`                                                                | the sort is read from the header, not from the indicator                                                         |
| RowHeader         | `rowheader`; in grid mode it names its row (`aria-labelledby`)                                                                       | moving down a column reads which row each cell belongs to                                                        |
| Row               | `aria-selected` on selectable rows and `aria-disabled` on disabled ones in grid mode only; `aria-rowindex` when virtualized          | a table-mode row says nothing it cannot act on; the checkbox carries the state there                             |
| RowCheckbox       | `role="checkbox"`, named "Select" plus its row header; `aria-disabled` on a disabled row                                             | ten checkboxes are not all read as "Select"                                                                      |
| SelectAllCheckbox | `role="checkbox"`, named "Select all", `aria-checked="mixed"` while some rows are selected                                           | the header checkbox tells whether the page is all, some or none selected                                         |
| SortIndicator     | `aria-hidden`                                                                                                                        | the arrow is for sight; `aria-sort` says it                                                                      |
| Root              | one polite `role="status"` region next to the table, always mounted                                                                  | sorts, ranges and select-all are announced, since readers do not announce `aria-sort` or `aria-selected` changes |

- Labels: "Select", "Select all" and the announcements come from `labels`, so a translated app passes its own.
- Focus: in grid mode, one Tab stop on the last focused cell, else the first cell of the first selected row, else the first body cell; removing the focused row moves the stop to the same column of the next row, else the previous one. In table mode no cell takes focus.
- Target size: the examples draw rows 40 CSS px high, buttons 28 px and checkboxes with a 24 px target, the 24 px of WCAG 2.5.8.
- Screen readers: the roles and states are those of the HTML table and the WAI-ARIA grid pattern; how VoiceOver, NVDA, JAWS and TalkBack read a virtualized grid and the status announcements has not been tested by hand.
- Server rendering: the rows, `aria-sort`, the checkboxes' state, the grid's tab stop and the empty status region are rendered on the server.

## Focus order

1. In table mode the table is not a stop: Tab walks its sort buttons, checkboxes, links and buttons in reading order.
2. In grid mode the table is one Tab stop. Inside, the arrow keys, `Home`, `End`, `Control+Home`, `Control+End` and the page keys move between cells; a cell whose only control is a button, link or checkbox focuses that control.
3. A cell with several controls is entered with `Enter` or `F2`; `Tab` walks its controls and then leaves the table, and `Escape` or `F2` returns to the cell.

## Or something else

| Component              | Pick it when                                               |
| ---------------------- | ---------------------------------------------------------- |
| [Grid List](grid-list) | the rows have one cell each, a title and their own buttons |
| [Listbox](listbox)     | the rows are plain options to pick, with no columns        |
| [Tree](tree)           | the rows nest and parents open and close                   |

## Examples

| Example       | How                                                                                                                                                               |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`        | Members under a `Caption`, Name and Role sortable from a `SortTrigger`; the table holds the controlled `sort` and the app orders its rows.                        |
| `selection`   | `selectable` and `multiple`, a `RowCheckbox` per row and a `SelectAllCheckbox`; Alan Turing is disabled, and the selected values are listed below.                |
| `grid`        | `grid`: tasks with an owner button and Edit and Delete in their cells; `Enter` on a row header runs the row's `onAction`, and `Empty` shows when all are deleted. |
| `pagination`  | 23 invoices, five a page, with Pagination below; the app slices its rows by the page and the tab stop moves to the new page's first row.                          |
| `virtualized` | 1,000 orders as `rows`, `virtualized`, with fewer than 30 rows mounted; `Control+End` and the page keys reach rows that are not mounted.                          |

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .CheckboxIndicator {
    transition: opacity 100ms;
  }
}

.CheckboxIndicator[data-starting-style],
.CheckboxIndicator[data-ending-style] {
  opacity: 0;
}
```

With reduced motion there is no transition, and the check appears and goes at once: Base UI waits only for animations that run. A sort reorders the rows at once; the table does not animate rows.
