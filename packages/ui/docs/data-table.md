# Data Table

A table of rows that sorts, selects and pages, on hamur's Data Table and Pagination. The app sorts, filters and pages its own rows; the table holds the sort and the selection.

## Usage

Build the table from its parts: `DataTable` is the headless [Data Table](/docs/data-table) root in table mode, inside a bordered, horizontally scrolling box, and takes the root's props (`sort` and `onSortChange`, `value` and `onValueChange` with `selectable` and `multiple`, `aria-label`). Inside it put `DataTableCaption`, `DataTableHeader`, `DataTableBody` and `DataTableFooter`; in them `DataTableRow`, `DataTableColumnHeader`, `DataTableRowHeader` and `DataTableCell`. A column header that sorts has a `column` key and holds a `DataTableSortTrigger` with the title as its content; the trigger draws its own arrow, the double chevron until its column is sorted. `DataTableEmpty` is the row shown while the body has no rows; `colSpan` is the number of columns and its content the message. `DataTableRowCheckbox` and `DataTableSelectAllCheckbox` go in a cell and a column header, and each row that can be selected has a `value`.

The table orders nothing. Read `sort` in your own code, order and filter the rows, take the page, and render them: that is where a text filter, a page size and the columns shown live too. `DataTablePagination` takes the headless Pagination root's props (`itemCount`, `pageSize`, `value` and `onValueChange`, `onPageSizeChange`), the text before the controls as `selection` (Vue and Svelte: the `selection` slot or snippet; Angular: an element with the `selection` attribute), and `pageSizeOptions` to show the native "Rows per page" select. `DataTableViewOptions` is a Dropdown Menu of checkboxes and holds no state: give it `columns` as `{ value, label }`, `visible` as the values of the shown columns and `onVisibleChange` (Vue and Angular: the `visibleChange` event), which gets the next list in the order of `columns`; render a column only while it is in `visible`.

Angular cannot wrap its host element, and the parts need the root as an ancestor, so the box is its own element: `<div uiDataTableContainer><table uiDataTable …>`. `DataTableParts` lists every part for `imports`.

## Examples

| Example | Shows                                                                                                                     |
| ------- | ------------------------------------------------------------------------------------------------------------------------- |
| Default | Payments: a selection column, an email filter, sortable email and amount columns, the columns menu, rows per page, pages. |

## Notes

Differences from shadcn's: shadcn's data table is a guide and an example, not a registry item, and its example builds the table from a table library's column definitions. This item has no such dependency: it is thin styled parts over hamur's Data Table, the app's own state and the rows it renders. It keeps the guide's look: the bordered table, the sortable header with its arrow, the "n of m row(s) selected." line, "Rows per page", "Page n of m" and the four page buttons, the "View" menu with "Toggle columns", and "No results.". The sort is a header button that cycles ascending, descending and unsorted, where the guide opens a menu with "Asc", "Desc" and "Hide"; hiding is the View menu's job.

The table is a native `table` with its roles written out. The sorted column's header carries `aria-sort` whichever control sorted it, and a sort change is announced in a polite status region after the table. The sort arrow is hidden from assistive technology and the direction also shows as the arrow's shape, not colour alone. The checkbox column is hamur's: the select-all box is mixed, with a dash, while some but not all of the page's rows are selected, each row's box is named "Select" and its row header, and Shift selects the range. A selected row takes a tinted ground (`data-selected`) beside its checked box. The page buttons are the headless Pagination's, in a `nav` landmark: a button at its bound is `aria-disabled` rather than `disabled` and keeps focus. The first and last page buttons show from `sm` up. The sort triggers, checkboxes, menu and page buttons are at least 24 by 24 pixels and show the focus ring. Icons are lucide's, inline.

### From 0.1

0.2 drops the table library, so the item installs only the headless package.

- `useDataTable`, `createDataTableColumnHelper` and `dataTableFeatures` are gone, and so is the `table` prop of `DataTable`, `DataTablePagination` and `DataTableViewOptions`. Write the header and body rows in the template, as above.
- A column menu with "Asc", "Desc" and "Hide" is now a `DataTableSortTrigger` and the View menu; `DataTableColumnHeader` is the `th`, not a title component.
- Sorting, the filter, the page and the selection are your state: pass `sort` and `onSortChange`, `value` and `onValueChange` to `DataTable`, the page props to `DataTablePagination`, `columns` and `visible` to `DataTableViewOptions`.
- The selected count is the `selection` you write; a row's `data-state="selected"` is now `data-selected`.
