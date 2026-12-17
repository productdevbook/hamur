'use client'

import * as React from 'react'
import { DataTable as DataTablePrimitive } from '@hamur/ui-react/data-table'
import { Pagination } from '@hamur/ui-react/pagination'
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
function DataTable<Value, Multiple extends boolean | undefined = false>({
  className,
  ...props
}: Omit<DataTablePrimitive.Root.Props<Value, Multiple>, 'className'> & { className?: string }) {
  return (
    <div data-slot="data-table-container" className={dataTableClassName}>
      <DataTablePrimitive.Root
        data-slot="data-table"
        className={cn(tableClassName, className)}
        {...(props as DataTablePrimitive.Root.Props<Value, Multiple>)}
      />
    </div>
  )
}

/** The table's title, below the rows; it names the table unless the root has a label. */
function DataTableCaption({ className, ref, ...props }: DataTablePrimitive.Caption.Props) {
  return (
    <DataTablePrimitive.Caption
      data-slot="data-table-caption"
      className={cn(dataTableCaptionClassName, className)}
      ref={ref as React.Ref<HTMLTableCaptionElement>}
      {...props}
    />
  )
}

function DataTableHeader({ className, ...props }: DataTablePrimitive.Header.Props) {
  return (
    <DataTablePrimitive.Header
      data-slot="data-table-header"
      className={cn(tableHeaderClassName, className)}
      {...props}
    />
  )
}

function DataTableBody({ className, ...props }: DataTablePrimitive.Body.Props) {
  return (
    <DataTablePrimitive.Body
      data-slot="data-table-body"
      className={cn(tableBodyClassName, className)}
      {...props}
    />
  )
}

function DataTableFooter({ className, ...props }: DataTablePrimitive.Footer.Props) {
  return (
    <DataTablePrimitive.Footer
      data-slot="data-table-footer"
      className={cn(tableFooterClassName, className)}
      {...props}
    />
  )
}

function DataTableRow({ className, ...props }: DataTablePrimitive.Row.Props) {
  return (
    <DataTablePrimitive.Row
      data-slot="data-table-row"
      className={cn(tableRowClassName, dataTableRowClassName, className)}
      {...props}
    />
  )
}

/** A column's header cell; `column` makes it carry `aria-sort` while the root sorts by it. */
function DataTableColumnHeader({ className, ...props }: DataTablePrimitive.ColumnHeader.Props) {
  return (
    <DataTablePrimitive.ColumnHeader
      data-slot="data-table-column-header"
      className={cn(tableHeadClassName, className)}
      {...props}
    />
  )
}

/** The button that sorts its column, with the arrow that shows the direction. */
function DataTableSortTrigger({
  className,
  children,
  ...props
}: DataTablePrimitive.SortTrigger.Props) {
  return (
    <DataTablePrimitive.SortTrigger
      data-slot="data-table-sort-trigger"
      render={
        <Button
          variant="ghost"
          size="sm"
          className={cn(dataTableSortTriggerClassName, className)}
        />
      }
      {...props}
    >
      {children}
      <DataTablePrimitive.SortIndicator
        data-slot="data-table-sort-indicator"
        className={dataTableSortIndicatorClassName}
      >
        <SvgIcon className={dataTableSortUnsortedClassName}>
          <path d="m7 15 5 5 5-5" />
          <path d="m7 9 5-5 5 5" />
        </SvgIcon>
        <SvgIcon className={dataTableSortAscendingClassName}>
          <path d="m5 12 7-7 7 7" />
          <path d="M12 19V5" />
        </SvgIcon>
        <SvgIcon className={dataTableSortDescendingClassName}>
          <path d="M12 5v14" />
          <path d="m19 12-7 7-7-7" />
        </SvgIcon>
      </DataTablePrimitive.SortIndicator>
    </DataTablePrimitive.SortTrigger>
  )
}

/** The cell that names its row: the row's checkbox and the announcements read it. */
function DataTableRowHeader({ className, ...props }: DataTablePrimitive.RowHeader.Props) {
  return (
    <DataTablePrimitive.RowHeader
      data-slot="data-table-row-header"
      className={cn(tableCellClassName, dataTableRowHeaderClassName, className)}
      {...props}
    />
  )
}

function DataTableCell({ className, ...props }: DataTablePrimitive.Cell.Props) {
  return (
    <DataTablePrimitive.Cell
      data-slot="data-table-cell"
      className={cn(tableCellClassName, className)}
      {...props}
    />
  )
}

/** The row shown while the body has no rows; `colSpan` is the number of columns. */
function DataTableEmpty({
  className,
  colSpan,
  children,
  ...props
}: DataTablePrimitive.Empty.Props & { colSpan?: number }) {
  return (
    <DataTablePrimitive.Empty
      data-slot="data-table-empty"
      className={cn(tableRowClassName, className)}
      {...props}
    >
      <DataTablePrimitive.Cell
        colSpan={colSpan}
        data-slot="data-table-cell"
        className={cn(tableCellClassName, dataTableEmptyClassName)}
      >
        {children}
      </DataTablePrimitive.Cell>
    </DataTablePrimitive.Empty>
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
function DataTablePagination({
  className,
  labels,
  selection,
  pageSizeOptions,
  ...props
}: Omit<Pagination.Root.Props, 'className' | 'children'> & {
  className?: string
  selection?: React.ReactNode
  pageSizeOptions?: readonly number[]
}) {
  return (
    <Pagination.Root
      data-slot="data-table-pagination"
      className={cn(dataTablePaginationClassName, className)}
      labels={{ ...dataTablePaginationLabels, ...labels }}
      {...props}
    >
      <div className={dataTablePaginationSelectionClassName}>{selection}</div>
      <div className={dataTablePaginationControlsClassName}>
        {pageSizeOptions ? (
          <label className={dataTablePaginationPageSizeClassName}>
            <span className={dataTablePaginationPageSizeLabelClassName}>Rows per page</span>
            <Pagination.PageSize
              options={pageSizeOptions}
              className={dataTablePaginationPageSizeSelectClassName}
            />
          </label>
        ) : null}
        <Pagination.Value className={dataTablePaginationPageClassName} />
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
function DataTableViewOptions({
  columns,
  visible,
  onVisibleChange,
}: {
  columns: readonly DataTableViewOptionsColumn[]
  visible: readonly string[]
  onVisibleChange: (visible: string[]) => void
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
          {columns.map((column) => (
            <DropdownMenuCheckboxItem
              key={column.value}
              checked={visible.includes(column.value)}
              onCheckedChange={(checked) =>
                onVisibleChange(
                  columns
                    .map((entry) => entry.value)
                    .filter((value) =>
                      value === column.value ? checked : visible.includes(value),
                    ),
                )
              }
            >
              {column.label}
            </DropdownMenuCheckboxItem>
          ))}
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
