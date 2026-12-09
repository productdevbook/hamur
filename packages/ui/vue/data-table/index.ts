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
} from '@tanstack/vue-table'

export { default as DataTable } from './DataTable.vue'
export { default as DataTableColumnHeader } from './DataTableColumnHeader.vue'
export { default as DataTablePagination } from './DataTablePagination.vue'
export { default as DataTableRowCheckbox } from './DataTableRowCheckbox.vue'
export { default as DataTableSelectAllCheckbox } from './DataTableSelectAllCheckbox.vue'
export { default as DataTableViewOptions } from './DataTableViewOptions.vue'

/**
 * The TanStack Table v9 features of shadcn's data-table example: sorting, column filters,
 * pagination, row selection and column visibility, with their client-side row models. Add a
 * feature here (and its row model) to use it in every data table of the app.
 */
export const dataTableFeatures = tableFeatures({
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

export type DataTableFeatures = typeof dataTableFeatures

/**
 * TanStack's own factory, called once at module scope: `useDataTable` is its `useAppTable` (the
 * table's state lives in TanStack's store, call it in `setup`) and `createDataTableColumnHelper`
 * its column helper, both bound to the features above.
 */
export const { useAppTable: useDataTable, createAppColumnHelper: createDataTableColumnHelper } =
  createTableHook({ features: dataTableFeatures })
