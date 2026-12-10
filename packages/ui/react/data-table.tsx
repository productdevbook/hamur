'use client'

import * as React from 'react'
import { DataTable as DataTablePrimitive } from '@hamur/ui-react/data-table'
import { Pagination } from '@hamur/ui-react/pagination'
import {
  FlexRender,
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
  type CellData,
  type Column,
  type RowData,
  type SortingState,
  type Table as TanStackTable,
} from '@tanstack/react-table'
import { checkboxClassName, checkboxIndicatorClassName } from '../styles/checkbox.ts'
import {
  dataTableCheckboxCheckClassName,
  dataTableCheckboxClassName,
  dataTableCheckboxMinusClassName,
  dataTableClassName,
  dataTableColumnHeaderClassName,
  dataTableColumnHeaderTriggerClassName,
  dataTableEmptyClassName,
  dataTablePaginationButtonClassName,
  dataTablePaginationButtonsClassName,
  dataTablePaginationClassName,
  dataTablePaginationControlsClassName,
  dataTablePaginationEdgeButtonClassName,
  dataTablePaginationPageClassName,
  dataTablePaginationPageSizeClassName,
  dataTablePaginationPageSizeLabelClassName,
  dataTablePaginationPageSizeTriggerClassName,
  dataTablePaginationSelectionClassName,
  dataTableRowHeaderClassName,
  dataTableViewOptionsContentClassName,
  dataTableViewOptionsItemClassName,
  dataTableViewOptionsTriggerClassName,
} from '../styles/data-table.ts'
import {
  tableBodyClassName,
  tableCellClassName,
  tableClassName,
  tableContainerClassName,
  tableHeadClassName,
  tableHeaderClassName,
  tableRowClassName,
} from '../styles/table.ts'
import { cn } from '../styles/utils.ts'
import { Button } from './button.tsx'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './dropdown-menu.tsx'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select.tsx'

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
 * TanStack's own factory, called once at module scope: `useDataTable` is its `useAppTable` (the
 * table's state lives in TanStack's store) and `createDataTableColumnHelper` its column helper,
 * both bound to the features above.
 */
const { useAppTable: useDataTable, createAppColumnHelper: createDataTableColumnHelper } =
  createTableHook({ features: dataTableFeatures })

// lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309).
function SvgIcon({ children, ...props }: React.ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

function CheckIcon() {
  return (
    <SvgIcon className={dataTableCheckboxCheckClassName}>
      <path d="M20 6 9 17l-5-5" />
    </SvgIcon>
  )
}

function MinusIcon() {
  return (
    <SvgIcon className={dataTableCheckboxMinusClassName}>
      <path d="M5 12h14" />
    </SvgIcon>
  )
}

function ArrowUpIcon() {
  return (
    <SvgIcon>
      <path d="m5 12 7-7 7 7" />
      <path d="M12 19V5" />
    </SvgIcon>
  )
}

function ArrowDownIcon() {
  return (
    <SvgIcon>
      <path d="M12 5v14" />
      <path d="m19 12-7 7-7-7" />
    </SvgIcon>
  )
}

function ChevronsUpDownIcon() {
  return (
    <SvgIcon>
      <path d="m7 15 5 5 5-5" />
      <path d="m7 9 5-5 5 5" />
    </SvgIcon>
  )
}

function EyeOffIcon() {
  return (
    <SvgIcon>
      <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
      <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
      <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
      <path d="m2 2 20 20" />
    </SvgIcon>
  )
}

function ChevronLeftIcon() {
  return (
    <SvgIcon>
      <path d="m15 18-6-6 6-6" />
    </SvgIcon>
  )
}

function ChevronRightIcon() {
  return (
    <SvgIcon>
      <path d="m9 18 6-6-6-6" />
    </SvgIcon>
  )
}

function ChevronsLeftIcon() {
  return (
    <SvgIcon>
      <path d="m11 17-5-5 5-5" />
      <path d="m18 17-5-5 5-5" />
    </SvgIcon>
  )
}

function ChevronsRightIcon() {
  return (
    <SvgIcon>
      <path d="m6 17 5-5-5-5" />
      <path d="m13 17 5-5-5-5" />
    </SvgIcon>
  )
}

function Settings2Icon() {
  return (
    <SvgIcon>
      <path d="M14 17H5" />
      <path d="M19 7h-9" />
      <circle cx="17" cy="17" r="3" />
      <circle cx="7" cy="7" r="3" />
    </SvgIcon>
  )
}

type DataTableSort = DataTablePrimitive.Root.Props<string>['sort']

function toSort(sorting: SortingState): DataTableSort {
  const first = sorting[0]
  return first ? { column: first.id, direction: first.desc ? 'descending' : 'ascending' } : null
}

function toSorting(sort: DataTableSort): SortingState {
  return sort ? [{ id: sort.column, desc: sort.direction === 'descending' }] : []
}

/**
 * The table of a `useDataTable` instance on hamur's Data Table parts in table mode: its
 * header groups, the current page's rows, or "No results.". TanStack's sorting is the table's
 * `sort` (so the sorted header carries `aria-sort`) and its row selection the table's value, which
 * `DataTableRowCheckbox` and `DataTableSelectAllCheckbox` change. `rowHeader` is the id of the
 * column whose cells name their rows, the first data column by default.
 */
function DataTable<TData extends RowData>({
  table,
  rowHeader,
  className,
  ...props
}: Omit<DataTablePrimitive.Root.Props<string, boolean>, 'className'> & {
  table: TanStackTable<DataTableFeatures, TData>
  rowHeader?: string
  className?: string
}) {
  const rows = table.getRowModel().rows
  const selection = table.atoms.rowSelection.get()
  const selected = Object.keys(selection).filter((id) => selection[id])
  const multiple = table.options.enableMultiRowSelection !== false
  const headerColumn =
    rowHeader ?? table.getVisibleLeafColumns().find((column) => column.accessorFn !== undefined)?.id
  return (
    <div data-slot="data-table" className={cn(dataTableClassName, className)}>
      <div data-slot="table-container" className={tableContainerClassName}>
        <DataTablePrimitive.Root
          data-slot="table"
          className={tableClassName}
          sort={toSort(table.atoms.sorting.get())}
          onSortChange={(sort) => table.setSorting(toSorting(sort))}
          selectable={table.options.enableRowSelection !== false}
          multiple={multiple}
          value={multiple ? selected : (selected[0] ?? null)}
          onValueChange={(value) =>
            table.setRowSelection(
              Object.fromEntries(
                (Array.isArray(value) ? value : value == null ? [] : [value]).map((id) => [
                  id,
                  true as const,
                ]),
              ),
            )
          }
          {...props}
        >
          <DataTablePrimitive.Header data-slot="table-header" className={tableHeaderClassName}>
            {table.getHeaderGroups().map((headerGroup) => (
              <DataTablePrimitive.Row
                key={headerGroup.id}
                data-slot="table-row"
                className={tableRowClassName}
              >
                {headerGroup.headers.map((header) => (
                  <DataTablePrimitive.ColumnHeader
                    key={header.id}
                    column={header.column.id}
                    colSpan={header.colSpan}
                    data-slot="table-head"
                    className={tableHeadClassName}
                  >
                    {header.isPlaceholder ? null : <FlexRender header={header} />}
                  </DataTablePrimitive.ColumnHeader>
                ))}
              </DataTablePrimitive.Row>
            ))}
          </DataTablePrimitive.Header>
          <DataTablePrimitive.Body data-slot="table-body" className={tableBodyClassName}>
            {rows.map((row) => (
              <DataTablePrimitive.Row
                key={row.id}
                value={row.id}
                selectable={row.getCanSelect()}
                data-slot="table-row"
                data-state={row.getIsSelected() ? 'selected' : undefined}
                className={tableRowClassName}
              >
                {row.getVisibleCells().map((cell) =>
                  cell.column.id === headerColumn ? (
                    <DataTablePrimitive.RowHeader
                      key={cell.id}
                      data-slot="table-cell"
                      className={cn(tableCellClassName, dataTableRowHeaderClassName)}
                    >
                      <FlexRender cell={cell} />
                    </DataTablePrimitive.RowHeader>
                  ) : (
                    <DataTablePrimitive.Cell
                      key={cell.id}
                      data-slot="table-cell"
                      className={tableCellClassName}
                    >
                      <FlexRender cell={cell} />
                    </DataTablePrimitive.Cell>
                  ),
                )}
              </DataTablePrimitive.Row>
            ))}
            <DataTablePrimitive.Empty data-slot="table-row" className={tableRowClassName}>
              <DataTablePrimitive.Cell
                colSpan={table.getVisibleLeafColumns().length}
                data-slot="table-cell"
                className={cn(tableCellClassName, dataTableEmptyClassName)}
              >
                No results.
              </DataTablePrimitive.Cell>
            </DataTablePrimitive.Empty>
          </DataTablePrimitive.Body>
        </DataTablePrimitive.Root>
      </div>
    </div>
  )
}

/** A row's checkbox, named "Select" and the row's header; Shift selects the range. */
function DataTableRowCheckbox({ className, ...props }: DataTablePrimitive.RowCheckbox.Props) {
  return (
    <DataTablePrimitive.RowCheckbox
      data-slot="data-table-row-checkbox"
      className={cn(checkboxClassName, dataTableCheckboxClassName, className)}
      {...props}
    >
      <DataTablePrimitive.CheckboxIndicator
        data-slot="data-table-checkbox-indicator"
        className={checkboxIndicatorClassName}
      >
        <CheckIcon />
      </DataTablePrimitive.CheckboxIndicator>
    </DataTablePrimitive.RowCheckbox>
  )
}

/** The header's checkbox: checked, mixed or not, over the rows of the page. */
function DataTableSelectAllCheckbox({
  className,
  ...props
}: DataTablePrimitive.SelectAllCheckbox.Props) {
  return (
    <DataTablePrimitive.SelectAllCheckbox
      data-slot="data-table-select-all-checkbox"
      className={cn(checkboxClassName, dataTableCheckboxClassName, className)}
      {...props}
    >
      <DataTablePrimitive.CheckboxIndicator
        data-slot="data-table-checkbox-indicator"
        className={checkboxIndicatorClassName}
      >
        <CheckIcon />
        <MinusIcon />
      </DataTablePrimitive.CheckboxIndicator>
    </DataTablePrimitive.SelectAllCheckbox>
  )
}

/** A column's header: its title, or a menu that sorts the column or hides it when it can. */
function DataTableColumnHeader<TData extends RowData, TValue extends CellData>({
  column,
  title,
  className,
  ...props
}: React.ComponentProps<'div'> & {
  column: Column<DataTableFeatures, TData, TValue>
  title: string
}) {
  if (!column.getCanSort()) {
    return (
      <div data-slot="data-table-column-header" className={cn(className)} {...props}>
        {title}
      </div>
    )
  }
  const sorted = column.getIsSorted()
  return (
    <div
      data-slot="data-table-column-header"
      className={cn(dataTableColumnHeaderClassName, className)}
      {...props}
    >
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="sm" className={dataTableColumnHeaderTriggerClassName} />
          }
        >
          <span>{title}</span>
          {sorted === 'desc' ? (
            <ArrowDownIcon />
          ) : sorted === 'asc' ? (
            <ArrowUpIcon />
          ) : (
            <ChevronsUpDownIcon />
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onClick={() => column.toggleSorting(false)}>
            <ArrowUpIcon />
            Asc
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => column.toggleSorting(true)}>
            <ArrowDownIcon />
            Desc
          </DropdownMenuItem>
          {column.getCanHide() ? (
            <React.Fragment>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => column.toggleVisibility(false)}>
                <EyeOffIcon />
                Hide
              </DropdownMenuItem>
            </React.Fragment>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

// shadcn's names of the page buttons, on the headless controls' `aria-label`.
const dataTablePaginationLabels = {
  first: 'Go to first page',
  previous: 'Go to previous page',
  next: 'Go to next page',
  last: 'Go to last page',
}

/** The selected-row count, the page size, the page number and the page buttons. */
function DataTablePagination<TData extends RowData>({
  table,
  className,
  ...props
}: React.ComponentProps<'div'> & { table: TanStackTable<DataTableFeatures, TData> }) {
  const { pageIndex, pageSize } = table.atoms.pagination.get()
  return (
    <div
      data-slot="data-table-pagination"
      className={cn(dataTablePaginationClassName, className)}
      {...props}
    >
      <div className={dataTablePaginationSelectionClassName}>
        {table.getFilteredSelectedRowModel().rows.length} of{' '}
        {table.getFilteredRowModel().rows.length} row(s) selected.
      </div>
      <Pagination.Root
        value={pageIndex + 1}
        totalPages={table.getPageCount()}
        onValueChange={(page) => table.setPageIndex(page - 1)}
        labels={dataTablePaginationLabels}
        className={dataTablePaginationControlsClassName}
      >
        <div className={dataTablePaginationPageSizeClassName}>
          <p className={dataTablePaginationPageSizeLabelClassName}>Rows per page</p>
          <Select value={pageSize} onValueChange={(value) => table.setPageSize(Number(value))}>
            <SelectTrigger
              size="sm"
              aria-label="Rows per page"
              className={dataTablePaginationPageSizeTriggerClassName}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent side="top">
              {[10, 20, 25, 30, 40, 50].map((size) => (
                <SelectItem key={size} value={size}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Pagination.Value render={<div className={dataTablePaginationPageClassName} />} />
        <div className={dataTablePaginationButtonsClassName}>
          <Pagination.First
            render={
              <Button
                variant="outline"
                size="icon"
                className={dataTablePaginationEdgeButtonClassName}
              />
            }
          >
            <span className="sr-only">Go to first page</span>
            <ChevronsLeftIcon />
          </Pagination.First>
          <Pagination.Previous
            render={
              <Button
                variant="outline"
                size="icon"
                className={dataTablePaginationButtonClassName}
              />
            }
          >
            <span className="sr-only">Go to previous page</span>
            <ChevronLeftIcon />
          </Pagination.Previous>
          <Pagination.Next
            render={
              <Button
                variant="outline"
                size="icon"
                className={dataTablePaginationButtonClassName}
              />
            }
          >
            <span className="sr-only">Go to next page</span>
            <ChevronRightIcon />
          </Pagination.Next>
          <Pagination.Last
            render={
              <Button
                variant="outline"
                size="icon"
                className={dataTablePaginationEdgeButtonClassName}
              />
            }
          >
            <span className="sr-only">Go to last page</span>
            <ChevronsRightIcon />
          </Pagination.Last>
        </div>
      </Pagination.Root>
    </div>
  )
}

/** A menu that shows or hides each data column that can hide. */
function DataTableViewOptions<TData extends RowData>({
  table,
}: {
  table: TanStackTable<DataTableFeatures, TData>
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="outline" size="sm" className={dataTableViewOptionsTriggerClassName} />
        }
      >
        <Settings2Icon />
        View
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={dataTableViewOptionsContentClassName}>
        <DropdownMenuGroup>
          <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {table
            .getAllColumns()
            .filter((column) => column.accessorFn !== undefined && column.getCanHide())
            .map((column) => (
              <DropdownMenuCheckboxItem
                key={column.id}
                className={dataTableViewOptionsItemClassName}
                checked={column.getIsVisible()}
                onCheckedChange={(checked) => column.toggleVisibility(checked)}
              >
                {column.id}
              </DropdownMenuCheckboxItem>
            ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export {
  DataTable,
  DataTableColumnHeader,
  DataTablePagination,
  DataTableRowCheckbox,
  DataTableSelectAllCheckbox,
  DataTableViewOptions,
  createDataTableColumnHelper,
  dataTableFeatures,
  useDataTable,
  type DataTableFeatures,
}
