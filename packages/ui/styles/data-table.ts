// shadcn's data-table guide and its `data-table-demo` example (ui.shadcn.com/docs/components/data-table):
// no registry item, so no fixture. The table parts reuse `table`'s classes.

/** The scrolling, bordered `<div>` around the `<table>` (`data-slot="data-table-container"`). */
export const dataTableClassName = 'relative w-full overflow-x-auto rounded-md border'

export const dataTableCaptionClassName = 'px-2 py-3 text-start text-sm text-muted-foreground'

/** A row's `data-selected`, Base UI's attribute, filled as shadcn's `data-[state=selected]`. */
export const dataTableRowClassName = 'data-selected:bg-muted'

/** The one cell of the "No results." row. */
export const dataTableEmptyClassName = 'h-24 text-center'

/** The sort trigger, a ghost `sm` Button; its indicator holds the three icons. */
export const dataTableSortTriggerClassName = '-ms-3 h-8'

export const dataTableSortIndicatorClassName = 'inline-flex size-4 items-center justify-center'

/** lucide's ChevronsUpDown, shown while the column is not the sorted one. */
export const dataTableSortUnsortedClassName = 'in-data-sort-direction:hidden'

/** lucide's ArrowUp, shown while the column is sorted ascending. */
export const dataTableSortAscendingClassName = 'hidden in-data-[sort-direction=ascending]:block'

/** lucide's ArrowDown, shown while the column is sorted descending. */
export const dataTableSortDescendingClassName = 'hidden in-data-[sort-direction=descending]:block'

export const dataTablePaginationClassName =
  'flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-2'

/** "n of m row(s) selected." */
export const dataTablePaginationSelectionClassName = 'flex-1 text-sm text-muted-foreground'

export const dataTablePaginationControlsClassName =
  'flex flex-wrap items-center gap-x-6 gap-y-2 lg:gap-x-8'

export const dataTablePaginationPageSizeClassName = 'flex items-center gap-2'

export const dataTablePaginationPageSizeLabelClassName = 'text-sm font-medium'

/** The page-size `<select>`, native as the headless `Pagination.PageSize` renders it. */
export const dataTablePaginationPageSizeSelectClassName =
  'h-8 rounded-md border border-input bg-transparent px-2 text-sm shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 dark:bg-input/30'

/** "Page n of m". */
export const dataTablePaginationPageClassName =
  'flex min-w-[100px] items-center justify-center text-sm font-medium'

export const dataTablePaginationButtonsClassName = 'flex items-center gap-2'

/** The previous and next page buttons. */
export const dataTablePaginationButtonClassName = 'size-8'

/** The first and last page buttons, shown from `sm` up. */
export const dataTablePaginationEdgeButtonClassName = 'hidden size-8 sm:flex'

export const dataTableViewOptionsTriggerClassName = 'ms-auto h-8'

export const dataTableViewOptionsContentClassName = 'w-[150px]'

/** The row's header cell (`DataTable.RowHeader`, a `th`), drawn as the row's other cells. */
export const dataTableRowHeaderClassName = 'text-start font-normal'

/** `checkbox`'s box, filled while some but not all rows are selected too. */
export const dataTableCheckboxClassName =
  'data-indeterminate:border-primary data-indeterminate:bg-primary data-indeterminate:text-primary-foreground'

/** lucide's Check, hidden while the box is mixed. */
export const dataTableCheckboxCheckClassName = 'in-data-indeterminate:hidden'

/** lucide's Minus, shown while the box is mixed. */
export const dataTableCheckboxMinusClassName = 'hidden in-data-indeterminate:block'
