import { For, Show, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  DataTable as DataTablePrimitive,
  type DataTableBodyProps,
  type DataTableCaptionProps,
  type DataTableCellProps,
  type DataTableColumnHeaderProps,
  type DataTableEmptyProps,
  type DataTableFooterProps,
  type DataTableHeaderProps,
  type DataTableRootProps,
  type DataTableRowCheckboxProps,
  type DataTableRowHeaderProps,
  type DataTableRowProps,
  type DataTableSelectAllCheckboxProps,
  type DataTableSortTriggerProps,
} from '@hamur/ui-solid/data-table'
import { Pagination, type PaginationRootProps } from '@hamur/ui-solid/pagination'
import { checkboxClassName, checkboxIndicatorClassName } from '../styles/checkbox.ts'
import {
  dataTableCaptionClassName,
  dataTableCheckboxCheckClassName,
  dataTableCheckboxClassName,
  dataTableCheckboxMinusClassName,
  dataTableClassName,
  dataTableEmptyClassName,
  dataTablePaginationButtonClassName,
  dataTablePaginationButtonsClassName,
  dataTablePaginationClassName,
  dataTablePaginationControlsClassName,
  dataTablePaginationEdgeButtonClassName,
  dataTablePaginationPageClassName,
  dataTablePaginationPageSizeClassName,
  dataTablePaginationPageSizeLabelClassName,
  dataTablePaginationPageSizeSelectClassName,
  dataTablePaginationSelectionClassName,
  dataTableRowClassName,
  dataTableRowHeaderClassName,
  dataTableSortAscendingClassName,
  dataTableSortDescendingClassName,
  dataTableSortIndicatorClassName,
  dataTableSortTriggerClassName,
  dataTableSortUnsortedClassName,
  dataTableViewOptionsContentClassName,
  dataTableViewOptionsTriggerClassName,
} from '../styles/data-table.ts'
import {
  tableBodyClassName,
  tableCellClassName,
  tableClassName,
  tableFooterClassName,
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
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './dropdown-menu.tsx'

// lucide's icons, inline and hidden from assistive technology (10 · As built, BN-309).
function SvgIcon(props: { class?: string; children: JSX.Element }) {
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
      class={props.class}
    >
      {props.children}
    </svg>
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
 * The table, a native `table` in its bordered, horizontally scrolling container. The props are
 * the headless Root's: the app holds `sort` and the selection, and orders, filters and pages its
 * own rows.
 */
function DataTable<Value, Multiple extends boolean | undefined = false>(
  props: Omit<DataTableRootProps<Value, Multiple>, 'class'> & { class?: string },
) {
  const rest = omit(props, 'class')
  return (
    <div data-slot="data-table-container" class={dataTableClassName}>
      <DataTablePrimitive.Root
        data-slot="data-table"
        class={cn(tableClassName, props.class)}
        {...(rest as DataTableRootProps<Value, Multiple>)}
      />
    </div>
  )
}

/** The table's title, below the rows; it names the table unless the root has a label. */
function DataTableCaption(props: DataTableCaptionProps) {
  const rest = omit(props, 'class')
  return (
    <DataTablePrimitive.Caption
      data-slot="data-table-caption"
      class={cn(dataTableCaptionClassName, props.class)}
      {...rest}
    />
  )
}

function DataTableHeader(props: DataTableHeaderProps) {
  const rest = omit(props, 'class')
  return (
    <DataTablePrimitive.Header
      data-slot="data-table-header"
      class={cn(tableHeaderClassName, props.class)}
      {...rest}
    />
  )
}

function DataTableBody(props: DataTableBodyProps) {
  const rest = omit(props, 'class')
  return (
    <DataTablePrimitive.Body
      data-slot="data-table-body"
      class={cn(tableBodyClassName, props.class)}
      {...rest}
    />
  )
}

function DataTableFooter(props: DataTableFooterProps) {
  const rest = omit(props, 'class')
  return (
    <DataTablePrimitive.Footer
      data-slot="data-table-footer"
      class={cn(tableFooterClassName, props.class)}
      {...rest}
    />
  )
}

function DataTableRow(props: DataTableRowProps) {
  const rest = omit(props, 'class')
  return (
    <DataTablePrimitive.Row
      data-slot="data-table-row"
      class={cn(tableRowClassName, dataTableRowClassName, props.class)}
      {...rest}
    />
  )
}

/** A column's header cell; `column` makes it carry `aria-sort` while the root sorts by it. */
function DataTableColumnHeader(props: DataTableColumnHeaderProps) {
  const rest = omit(props, 'class')
  return (
    <DataTablePrimitive.ColumnHeader
      data-slot="data-table-column-header"
      class={cn(tableHeadClassName, props.class)}
      {...rest}
    />
  )
}

/** The button that sorts its column, with the arrow that shows the direction. */
function DataTableSortTrigger(props: DataTableSortTriggerProps) {
  const rest = omit(props, 'class', 'children')
  return (
    <DataTablePrimitive.SortTrigger
      data-slot="data-table-sort-trigger"
      render={(buttonProps) => <Button variant="ghost" size="sm" {...buttonProps} />}
      class={cn(dataTableSortTriggerClassName, props.class)}
      {...rest}
    >
      {props.children}
      <DataTablePrimitive.SortIndicator
        data-slot="data-table-sort-indicator"
        class={dataTableSortIndicatorClassName}
      >
        <SvgIcon class={dataTableSortUnsortedClassName}>
          <path d="m7 15 5 5 5-5" />
          <path d="m7 9 5-5 5 5" />
        </SvgIcon>
        <SvgIcon class={dataTableSortAscendingClassName}>
          <path d="m5 12 7-7 7 7" />
          <path d="M12 19V5" />
        </SvgIcon>
        <SvgIcon class={dataTableSortDescendingClassName}>
          <path d="M12 5v14" />
          <path d="m19 12-7 7-7-7" />
        </SvgIcon>
      </DataTablePrimitive.SortIndicator>
    </DataTablePrimitive.SortTrigger>
  )
}

/** The cell that names its row: the row's checkbox and the announcements read it. */
function DataTableRowHeader(props: DataTableRowHeaderProps) {
  const rest = omit(props, 'class')
  return (
    <DataTablePrimitive.RowHeader
      data-slot="data-table-row-header"
      class={cn(tableCellClassName, dataTableRowHeaderClassName, props.class)}
      {...rest}
    />
  )
}

function DataTableCell(props: DataTableCellProps) {
  const rest = omit(props, 'class')
  return (
    <DataTablePrimitive.Cell
      data-slot="data-table-cell"
      class={cn(tableCellClassName, props.class)}
      {...rest}
    />
  )
}

/** The row shown while the body has no rows; `colspan` is the number of columns. */
function DataTableEmpty(props: DataTableEmptyProps & { colspan?: number }) {
  const rest = omit(props, 'class', 'colspan', 'children')
  return (
    <DataTablePrimitive.Empty
      data-slot="data-table-empty"
      class={cn(tableRowClassName, props.class)}
      {...rest}
    >
      <DataTablePrimitive.Cell
        colspan={props.colspan}
        data-slot="data-table-cell"
        class={cn(tableCellClassName, dataTableEmptyClassName)}
      >
        {props.children}
      </DataTablePrimitive.Cell>
    </DataTablePrimitive.Empty>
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

// shadcn's names of the page buttons, on the headless controls' `aria-label`.
const dataTablePaginationLabels = {
  first: 'Go to first page',
  previous: 'Go to previous page',
  next: 'Go to next page',
  last: 'Go to last page',
}

/**
 * The page buttons, the page number and, with `pageSizeOptions`, the page size, on the headless
 * Pagination: its props are the Root's. `selection` is the text before the controls, such as
 * "2 of 12 row(s) selected."
 */
function DataTablePagination(
  props: Omit<PaginationRootProps, 'class' | 'children'> & {
    class?: string
    selection?: JSX.Element
    pageSizeOptions?: readonly number[]
  },
) {
  const rest = omit(props, 'class', 'labels', 'selection', 'pageSizeOptions')
  return (
    <Pagination.Root
      data-slot="data-table-pagination"
      class={cn(dataTablePaginationClassName, props.class)}
      labels={{ ...dataTablePaginationLabels, ...props.labels }}
      {...rest}
    >
      <div class={dataTablePaginationSelectionClassName}>{props.selection}</div>
      <div class={dataTablePaginationControlsClassName}>
        <Show when={props.pageSizeOptions}>
          <label class={dataTablePaginationPageSizeClassName}>
            <span class={dataTablePaginationPageSizeLabelClassName}>Rows per page</span>
            <Pagination.PageSize
              options={props.pageSizeOptions}
              class={dataTablePaginationPageSizeSelectClassName}
            />
          </label>
        </Show>
        <Pagination.Value class={dataTablePaginationPageClassName} />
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
      </div>
    </Pagination.Root>
  )
}

interface DataTableViewOptionsColumn {
  value: string
  label: string
}

/**
 * A menu that shows or hides columns. It holds no state: `visible` lists the values of the shown
 * columns and `onVisibleChange` gets the next list, in the order of `columns`.
 */
function DataTableViewOptions(props: {
  columns: readonly DataTableViewOptionsColumn[]
  visible: readonly string[]
  onVisibleChange: (visible: string[]) => void
}) {
  const toggle = (value: string, checked: boolean) =>
    props.onVisibleChange(
      props.columns
        .map((column) => column.value)
        .filter((entry) => (entry === value ? checked : props.visible.includes(entry))),
    )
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
          <For each={props.columns}>
            {(column) => (
              <DropdownMenuCheckboxItem
                checked={props.visible.includes(column.value)}
                onCheckedChange={(checked: boolean) => toggle(column.value, checked)}
              >
                {column.label}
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
  DataTableBody,
  DataTableCaption,
  DataTableCell,
  DataTableColumnHeader,
  DataTableEmpty,
  DataTableFooter,
  DataTableHeader,
  DataTablePagination,
  DataTableRow,
  DataTableRowCheckbox,
  DataTableRowHeader,
  DataTableSelectAllCheckbox,
  DataTableSortTrigger,
  DataTableViewOptions,
}
