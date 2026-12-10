import { For, Show, merge, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import {
  DataTable as DataTablePrimitive,
  type DataTableRootProps,
  type DataTableRowCheckboxProps,
  type DataTableSelectAllCheckboxProps,
  type DataTableSort,
} from '@hamur/ui-solid/data-table'
import { Pagination } from '@hamur/ui-solid/pagination'
import { FlexRender, createTable } from '@hamur/ui-solid/unstable-tanstack-table'
import {
  columnFilteringFeature,
  columnVisibilityFeature,
  constructTable,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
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
  type TableOptions,
  type Table as TanStackTable,
} from '@tanstack/table-core'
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
 * A table of the features above, in a component: TanStack's `constructTable` on Solid signals
 * (`@hamur/ui-solid/unstable-tanstack-table`), so the table's state lives in the table. Pass
 * `data` or `state` as getters to follow a signal.
 */
function useDataTable<TData extends RowData>(
  options: Omit<TableOptions<DataTableFeatures, TData>, 'features'>,
): TanStackTable<DataTableFeatures, TData> {
  return createTable(
    constructTable<DataTableFeatures, TData>,
    merge(options, { features: dataTableFeatures }) as TableOptions<DataTableFeatures, TData>,
  )
}

/** TanStack's column helper, bound to the features above. */
function createDataTableColumnHelper<TData extends RowData>() {
  return createColumnHelper<DataTableFeatures, TData>()
}

// lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309).
function SvgIcon(props: ComponentProps<'svg'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
    />
  )
}

function CheckIcon() {
  return (
    <SvgIcon class={dataTableCheckboxCheckClassName}>
      <path d="M20 6 9 17l-5-5" />
    </SvgIcon>
  )
}

function MinusIcon() {
  return (
    <SvgIcon class={dataTableCheckboxMinusClassName}>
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

/**
 * The table of a `useDataTable` instance on hamur's Data Table parts in table mode: its
 * header groups, the current page's rows, or "No results.". TanStack's sorting is the table's
 * `sort` (so the sorted header carries `aria-sort`) and its row selection the table's value, which
 * `DataTableRowCheckbox` and `DataTableSelectAllCheckbox` change. `rowHeader` is the id of the
 * column whose cells name their rows, the first data column by default. Other props
 * (`aria-label`) go to the table.
 */
function DataTable<TData extends RowData>(
  props: Omit<DataTableRootProps<string, boolean>, 'class'> & {
    table: TanStackTable<DataTableFeatures, TData>
    rowHeader?: string
    class?: string
  },
) {
  const rest = omit(props, 'class', 'table', 'rowHeader')
  const multiple = () => props.table.options.enableMultiRowSelection !== false
  const sort = (): DataTableSort => {
    const first = props.table.atoms.sorting.get()[0]
    return first ? { column: first.id, direction: first.desc ? 'descending' : 'ascending' } : null
  }
  const value = () => {
    const selection = props.table.atoms.rowSelection.get()
    const selected = Object.keys(selection).filter((id) => selection[id])
    return multiple() ? selected : (selected[0] ?? null)
  }
  const headerColumn = () =>
    props.rowHeader ??
    props.table.getVisibleLeafColumns().find((column) => column.accessorFn !== undefined)?.id
  const onSortChange = (next: DataTableSort) => {
    const sorting: SortingState = next
      ? [{ id: next.column, desc: next.direction === 'descending' }]
      : []
    props.table.setSorting(sorting)
  }
  const onValueChange = (next: string[] | string | null) => {
    const ids = Array.isArray(next) ? next : next == null ? [] : [next]
    props.table.setRowSelection(Object.fromEntries(ids.map((id) => [id, true as const])))
  }
  return (
    <div data-slot="data-table" class={cn(dataTableClassName, props.class)}>
      <div data-slot="table-container" class={tableContainerClassName}>
        <DataTablePrimitive.Root
          data-slot="table"
          class={tableClassName}
          sort={sort()}
          onSortChange={onSortChange}
          selectable={props.table.options.enableRowSelection !== false}
          multiple={multiple()}
          value={value()}
          onValueChange={onValueChange}
          {...rest}
        >
          <DataTablePrimitive.Header data-slot="table-header" class={tableHeaderClassName}>
            <For each={props.table.getHeaderGroups()}>
              {(headerGroup) => (
                <DataTablePrimitive.Row data-slot="table-row" class={tableRowClassName}>
                  <For each={headerGroup.headers}>
                    {(header) => (
                      <DataTablePrimitive.ColumnHeader
                        column={header.column.id}
                        colspan={header.colSpan}
                        data-slot="table-head"
                        class={tableHeadClassName}
                      >
                        <Show when={!header.isPlaceholder}>
                          <FlexRender header={header} />
                        </Show>
                      </DataTablePrimitive.ColumnHeader>
                    )}
                  </For>
                </DataTablePrimitive.Row>
              )}
            </For>
          </DataTablePrimitive.Header>
          <DataTablePrimitive.Body data-slot="table-body" class={tableBodyClassName}>
            <For each={props.table.getRowModel().rows}>
              {(row) => (
                <DataTablePrimitive.Row
                  value={row.id}
                  selectable={row.getCanSelect()}
                  data-slot="table-row"
                  data-state={row.getIsSelected() ? 'selected' : undefined}
                  class={tableRowClassName}
                >
                  <For each={row.getVisibleCells()}>
                    {(cell) => (
                      <Show
                        when={cell.column.id === headerColumn()}
                        fallback={
                          <DataTablePrimitive.Cell
                            data-slot="table-cell"
                            class={tableCellClassName}
                          >
                            <FlexRender cell={cell} />
                          </DataTablePrimitive.Cell>
                        }
                      >
                        <DataTablePrimitive.RowHeader
                          data-slot="table-cell"
                          class={cn(tableCellClassName, dataTableRowHeaderClassName)}
                        >
                          <FlexRender cell={cell} />
                        </DataTablePrimitive.RowHeader>
                      </Show>
                    )}
                  </For>
                </DataTablePrimitive.Row>
              )}
            </For>
            <DataTablePrimitive.Empty data-slot="table-row" class={tableRowClassName}>
              <DataTablePrimitive.Cell
                colspan={props.table.getVisibleLeafColumns().length}
                data-slot="table-cell"
                class={cn(tableCellClassName, dataTableEmptyClassName)}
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
function DataTableRowCheckbox(props: DataTableRowCheckboxProps) {
  const rest = omit(props, 'class')
  return (
    <DataTablePrimitive.RowCheckbox
      data-slot="data-table-row-checkbox"
      class={cn(checkboxClassName, dataTableCheckboxClassName, props.class)}
      {...rest}
    >
      <DataTablePrimitive.CheckboxIndicator
        data-slot="data-table-checkbox-indicator"
        class={checkboxIndicatorClassName}
      >
        <CheckIcon />
      </DataTablePrimitive.CheckboxIndicator>
    </DataTablePrimitive.RowCheckbox>
  )
}

/** The header's checkbox: checked, mixed or not, over the rows of the page. */
function DataTableSelectAllCheckbox(props: DataTableSelectAllCheckboxProps) {
  const rest = omit(props, 'class')
  return (
    <DataTablePrimitive.SelectAllCheckbox
      data-slot="data-table-select-all-checkbox"
      class={cn(checkboxClassName, dataTableCheckboxClassName, props.class)}
      {...rest}
    >
      <DataTablePrimitive.CheckboxIndicator
        data-slot="data-table-checkbox-indicator"
        class={checkboxIndicatorClassName}
      >
        <CheckIcon />
        <MinusIcon />
      </DataTablePrimitive.CheckboxIndicator>
    </DataTablePrimitive.SelectAllCheckbox>
  )
}

/** A column's header: its title, or a menu that sorts the column or hides it when it can. */
function DataTableColumnHeader<TData extends RowData, TValue extends CellData>(
  props: ComponentProps<'div'> & {
    column: Column<DataTableFeatures, TData, TValue>
    title: string
  },
) {
  const rest = omit(props, 'class', 'column', 'title')
  return (
    <Show
      when={props.column.getCanSort()}
      fallback={
        <div data-slot="data-table-column-header" class={cn(props.class)} {...rest}>
          {props.title}
        </div>
      }
    >
      <div
        data-slot="data-table-column-header"
        class={cn(dataTableColumnHeaderClassName, props.class)}
        {...rest}
      >
        <DropdownMenu>
          <DropdownMenuTrigger
            render={(triggerProps) => <Button variant="ghost" size="sm" {...triggerProps} />}
            class={dataTableColumnHeaderTriggerClassName}
          >
            <span>{props.title}</span>
            <Show
              when={props.column.getIsSorted() === 'desc'}
              fallback={
                <Show when={props.column.getIsSorted() === 'asc'} fallback={<ChevronsUpDownIcon />}>
                  <ArrowUpIcon />
                </Show>
              }
            >
              <ArrowDownIcon />
            </Show>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onClick={() => props.column.toggleSorting(false)}>
              <ArrowUpIcon />
              Asc
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => props.column.toggleSorting(true)}>
              <ArrowDownIcon />
              Desc
            </DropdownMenuItem>
            <Show when={props.column.getCanHide()}>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => props.column.toggleVisibility(false)}>
                <EyeOffIcon />
                Hide
              </DropdownMenuItem>
            </Show>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </Show>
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
function DataTablePagination<TData extends RowData>(
  props: ComponentProps<'div'> & { table: TanStackTable<DataTableFeatures, TData> },
) {
  const rest = omit(props, 'class', 'table')
  return (
    <div
      data-slot="data-table-pagination"
      class={cn(dataTablePaginationClassName, props.class)}
      {...rest}
    >
      <div class={dataTablePaginationSelectionClassName}>
        {props.table.getFilteredSelectedRowModel().rows.length} of{' '}
        {props.table.getFilteredRowModel().rows.length} row(s) selected.
      </div>
      <Pagination.Root
        value={props.table.atoms.pagination.get().pageIndex + 1}
        totalPages={props.table.getPageCount()}
        onValueChange={(page) => props.table.setPageIndex(page - 1)}
        labels={dataTablePaginationLabels}
        class={dataTablePaginationControlsClassName}
      >
        <div class={dataTablePaginationPageSizeClassName}>
          <p class={dataTablePaginationPageSizeLabelClassName}>Rows per page</p>
          <Select
            value={props.table.atoms.pagination.get().pageSize}
            onValueChange={(value) => props.table.setPageSize(Number(value))}
          >
            <SelectTrigger
              size="sm"
              aria-label="Rows per page"
              class={dataTablePaginationPageSizeTriggerClassName}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent side="top">
              <For each={[10, 20, 25, 30, 40, 50]}>
                {(size) => <SelectItem value={size}>{size}</SelectItem>}
              </For>
            </SelectContent>
          </Select>
        </div>
        <Pagination.Value
          render={(valueProps) => <div {...valueProps} />}
          class={dataTablePaginationPageClassName}
        />
        <div class={dataTablePaginationButtonsClassName}>
          <Pagination.First
            render={(buttonProps) => <Button variant="outline" size="icon" {...buttonProps} />}
            class={dataTablePaginationEdgeButtonClassName}
          >
            <span class="sr-only">Go to first page</span>
            <ChevronsLeftIcon />
          </Pagination.First>
          <Pagination.Previous
            render={(buttonProps) => <Button variant="outline" size="icon" {...buttonProps} />}
            class={dataTablePaginationButtonClassName}
          >
            <span class="sr-only">Go to previous page</span>
            <ChevronLeftIcon />
          </Pagination.Previous>
          <Pagination.Next
            render={(buttonProps) => <Button variant="outline" size="icon" {...buttonProps} />}
            class={dataTablePaginationButtonClassName}
          >
            <span class="sr-only">Go to next page</span>
            <ChevronRightIcon />
          </Pagination.Next>
          <Pagination.Last
            render={(buttonProps) => <Button variant="outline" size="icon" {...buttonProps} />}
            class={dataTablePaginationEdgeButtonClassName}
          >
            <span class="sr-only">Go to last page</span>
            <ChevronsRightIcon />
          </Pagination.Last>
        </div>
      </Pagination.Root>
    </div>
  )
}

/** A menu that shows or hides each data column that can hide. */
function DataTableViewOptions<TData extends RowData>(props: {
  table: TanStackTable<DataTableFeatures, TData>
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={(triggerProps) => <Button variant="outline" size="sm" {...triggerProps} />}
        class={dataTableViewOptionsTriggerClassName}
      >
        <Settings2Icon />
        View
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" class={dataTableViewOptionsContentClassName}>
        <DropdownMenuGroup>
          <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <For
            each={props.table
              .getAllColumns()
              .filter((column) => column.accessorFn !== undefined && column.getCanHide())}
          >
            {(column) => (
              <DropdownMenuCheckboxItem
                class={dataTableViewOptionsItemClassName}
                checked={column.getIsVisible()}
                onCheckedChange={(checked: boolean) => column.toggleVisibility(checked)}
              >
                {column.id}
              </DropdownMenuCheckboxItem>
            )}
          </For>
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
