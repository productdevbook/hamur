// shadcn's data-table guide and its `data-table-demo` example (ui.shadcn.com/docs/components/data-table):
// no registry item, so no fixture; the reusable parts are the guide's `DataTableColumnHeader`,
// `DataTablePagination` and `DataTableViewOptions`.

/** The bordered `<div>` around the `<table>` (`data-slot="data-table"`). */
export const dataTableClassName = 'overflow-hidden rounded-md border'

/** The one cell of the "No results." row. */
export const dataTableEmptyClassName = 'h-24 text-center'

export const dataTableColumnHeaderClassName = 'flex items-center gap-2'

/** The menu trigger, a ghost `sm` Button; `data-popup-open` is Base UI's open-menu attribute. */
export const dataTableColumnHeaderTriggerClassName = '-ml-3 h-8 data-popup-open:bg-accent'

export const dataTablePaginationClassName = 'flex items-center justify-between px-2'

/** "n of m row(s) selected." */
export const dataTablePaginationSelectionClassName = 'flex-1 text-sm text-muted-foreground'

export const dataTablePaginationControlsClassName = 'flex items-center space-x-6 lg:space-x-8'

export const dataTablePaginationPageSizeClassName = 'flex items-center space-x-2'

export const dataTablePaginationPageSizeLabelClassName = 'text-sm font-medium'

export const dataTablePaginationPageSizeTriggerClassName = 'h-8 w-[70px]'

/** "Page n of m". */
export const dataTablePaginationPageClassName =
  'flex w-[100px] items-center justify-center text-sm font-medium'

export const dataTablePaginationButtonsClassName = 'flex items-center space-x-2'

/** The previous and next page buttons. */
export const dataTablePaginationButtonClassName = 'size-8'

/** The first and last page buttons, shown from `lg` up. */
export const dataTablePaginationEdgeButtonClassName = 'hidden size-8 lg:flex'

export const dataTableViewOptionsTriggerClassName = 'ml-auto hidden h-8 lg:flex'

export const dataTableViewOptionsContentClassName = 'w-[150px]'

export const dataTableViewOptionsItemClassName = 'capitalize'

/** The row's header cell (`DataTable.RowHeader`, a `th`), drawn as the row's other cells. */
export const dataTableRowHeaderClassName = 'text-left font-normal'

/** `checkbox`'s box, filled while some but not all rows are selected too. */
export const dataTableCheckboxClassName =
  'data-indeterminate:border-primary data-indeterminate:bg-primary data-indeterminate:text-primary-foreground'

/** lucide's Check, hidden while the box is mixed. */
export const dataTableCheckboxCheckClassName = 'in-data-indeterminate:hidden'

/** lucide's Minus, shown while the box is mixed. */
export const dataTableCheckboxMinusClassName = 'hidden in-data-indeterminate:block'
