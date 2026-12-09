import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  createTableHook,
  filterFn_includesString,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
} from '@tanstack/svelte-table'

/**
 * The TanStack Table v9 features of shadcn's data-table example: sorting, column filters,
 * pagination, row selection and column visibility, with their client-side row models. Add a
 * feature here (and its row model) to use it in every data table of the app.
 */
const dataTableFeatures = tableFeatures({
  columnFilteringFeature,
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
    text: sortFn_text,
  },
})

type DataTableFeatures = typeof dataTableFeatures

/**
 * TanStack's own factory, called once at module scope: `useDataTable` is its `createAppTable`
 * (call it in a component's `<script>`; the table's state lives in TanStack's store) and
 * `createDataTableColumnHelper` its column helper, both bound to the features above.
 */
const { createAppTable: useDataTable, createAppColumnHelper: createDataTableColumnHelper } =
  createTableHook({ features: dataTableFeatures })

export { default as DataTable } from './data-table.svelte'
export { default as DataTableColumnHeader } from './data-table-column-header.svelte'
export { default as DataTablePagination } from './data-table-pagination.svelte'
export { default as DataTableRowCheckbox } from './data-table-row-checkbox.svelte'
export { default as DataTableSelectAllCheckbox } from './data-table-select-all-checkbox.svelte'
export { default as DataTableViewOptions } from './data-table-view-options.svelte'
export { createDataTableColumnHelper, dataTableFeatures, useDataTable, type DataTableFeatures }
