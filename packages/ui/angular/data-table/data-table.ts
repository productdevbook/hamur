import { Component, computed, input } from '@angular/core'
import {
  DataTableBody as DataTableBodyPrimitive,
  DataTableCell as DataTableCellPrimitive,
  DataTableCheckboxIndicator as DataTableCheckboxIndicatorPrimitive,
  DataTableColumnHeader as DataTableColumnHeaderPrimitive,
  DataTableEmpty as DataTableEmptyPrimitive,
  DataTableHeader as DataTableHeaderPrimitive,
  DataTableRoot as DataTableRootPrimitive,
  DataTableRow as DataTableRowPrimitive,
  DataTableRowCheckbox as DataTableRowCheckboxPrimitive,
  DataTableRowHeader as DataTableRowHeaderPrimitive,
  DataTableSelectAllCheckbox as DataTableSelectAllCheckboxPrimitive,
  type DataTableSort,
  type DataTableSortChangeEvent,
  type DataTableValueChangeEvent,
} from '@hamur/ui-angular/data-table'
import { Pagination } from '@hamur/ui-angular/pagination'
import { SelectPortal as SelectPortalPrimitive } from '@hamur/ui-angular/select'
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
  type Column,
  type RowData,
  type SortingState,
  type Table as TanStackTable,
} from '@tanstack/angular-table'
import { checkboxClassName, checkboxIndicatorClassName } from '../../styles/checkbox.ts'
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
} from '../../styles/data-table.ts'
import {
  tableBodyClassName,
  tableCellClassName,
  tableClassName,
  tableContainerClassName,
  tableHeadClassName,
  tableHeaderClassName,
  tableRowClassName,
} from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'
import { Button } from '../button/button.ts'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../dropdown-menu/dropdown-menu.ts'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../select/select.ts'

type ClassValue = Parameters<typeof cn>[number]

/** What `DataTableColumnHeader` calls on its column; every column of a data table has it. */
type DataTableColumn = Pick<
  Column<DataTableFeatures, RowData, unknown>,
  'getCanHide' | 'getCanSort' | 'getIsSorted' | 'toggleSorting' | 'toggleVisibility'
>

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
 * TanStack's own factory, called once at module scope: `useDataTable` is its `injectAppTable`
 * (call it in an injection context, a field initializer, with a function of the options; the
 * table's state lives in TanStack's store, signal-backed) and `createDataTableColumnHelper` its
 * column helper, both bound to the features above.
 */
const { injectAppTable: useDataTable, createAppColumnHelper: createDataTableColumnHelper } =
  createTableHook({ features: dataTableFeatures })

/**
 * `<div uiDataTable [table]="table" aria-label="Payments">`: the table of a `useDataTable`
 * instance on hamur's Data Table parts in table mode, its header groups, the current page's
 * rows, or "No results.". TanStack's sorting is the table's `sort` (so the sorted header carries
 * `aria-sort`) and its row selection the table's value, which `uiDataTableRowCheckbox` and
 * `uiDataTableSelectAllCheckbox` change. `rowHeader` is the id of the column whose cells name
 * their rows, the first data column by default. `aria-label` and `aria-labelledby` name the
 * table, not the host. A header or cell is TanStack's `FlexRender`: a string, or a component from
 * `flexRenderComponent` (`DataTableColumnHeader`, `DataTableRowCheckbox`).
 */
@Component({
  selector: '[uiDataTable]',
  imports: [
    FlexRender,
    DataTableRootPrimitive,
    DataTableHeaderPrimitive,
    DataTableBodyPrimitive,
    DataTableRowPrimitive,
    DataTableColumnHeaderPrimitive,
    DataTableRowHeaderPrimitive,
    DataTableCellPrimitive,
    DataTableEmptyPrimitive,
  ],
  host: {
    'data-slot': 'data-table',
    '[class]': 'computedClass()',
    '[attr.aria-label]': 'null',
    '[attr.aria-labelledby]': 'null',
  },
  template: `
    <div data-slot="table-container" [class]="containerClassName">
      <table
        hamurDataTableRoot
        data-slot="table"
        [class]="tableClassName"
        [attr.aria-label]="ariaLabel()"
        [attr.aria-labelledby]="ariaLabelledby()"
        [sort]="sort()"
        [selectable]="table().options.enableRowSelection !== false"
        [multiple]="multiple()"
        [value]="value()"
        (sortChange)="onSortChange($event)"
        (valueChange)="onValueChange($event)"
      >
        <thead hamurDataTableHeader data-slot="table-header" [class]="headerClassName">
          @for (headerGroup of table().getHeaderGroups(); track headerGroup.id) {
            <tr hamurDataTableRow data-slot="table-row" [class]="rowClassName">
              @for (header of headerGroup.headers; track header.id) {
                <th
                  hamurDataTableColumnHeader
                  [column]="header.column.id"
                  [colSpan]="header.colSpan"
                  data-slot="table-head"
                  [class]="headClassName"
                >
                  @if (!header.isPlaceholder) {
                    <ng-container *flexRenderHeader="header; let value">{{ value }}</ng-container>
                  }
                </th>
              }
            </tr>
          }
        </thead>
        <tbody hamurDataTableBody data-slot="table-body" [class]="bodyClassName">
          @for (row of table().getRowModel().rows; track row.id) {
            <tr
              hamurDataTableRow
              [value]="row.id"
              [selectable]="row.getCanSelect()"
              data-slot="table-row"
              [attr.data-state]="row.getIsSelected() ? 'selected' : null"
              [class]="rowClassName"
            >
              @for (cell of row.getVisibleCells(); track cell.id) {
                @if (cell.column.id === headerColumn()) {
                  <th hamurDataTableRowHeader data-slot="table-cell" [class]="rowHeaderClassName">
                    <ng-container *flexRenderCell="cell; let value">{{ value }}</ng-container>
                  </th>
                } @else {
                  <td hamurDataTableCell data-slot="table-cell" [class]="cellClassName">
                    <ng-container *flexRenderCell="cell; let value">{{ value }}</ng-container>
                  </td>
                }
              }
            </tr>
          }
          <tr hamurDataTableEmpty data-slot="table-row" [class]="rowClassName">
            <td
              hamurDataTableCell
              [colSpan]="table().getVisibleLeafColumns().length"
              data-slot="table-cell"
              [class]="emptyClassName"
            >
              No results.
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  `,
})
class DataTable<TData extends RowData> {
  readonly table = input.required<TanStackTable<DataTableFeatures, TData>>()
  readonly rowHeader = input<string | undefined>(undefined)
  readonly ariaLabel = input<string | undefined>(undefined, { alias: 'aria-label' })
  readonly ariaLabelledby = input<string | undefined>(undefined, { alias: 'aria-labelledby' })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly containerClassName = tableContainerClassName
  protected readonly tableClassName = tableClassName
  protected readonly headerClassName = tableHeaderClassName
  protected readonly bodyClassName = tableBodyClassName
  protected readonly rowClassName = tableRowClassName
  protected readonly headClassName = tableHeadClassName
  protected readonly cellClassName = tableCellClassName
  protected readonly rowHeaderClassName = cn(tableCellClassName, dataTableRowHeaderClassName)
  protected readonly emptyClassName = cn(tableCellClassName, dataTableEmptyClassName)
  protected readonly computedClass = computed(() => cn(dataTableClassName, this.userClass()))
  protected readonly multiple = computed(
    () => this.table().options.enableMultiRowSelection !== false,
  )
  protected readonly sort = computed<DataTableSort>(() => {
    const first = this.table().atoms.sorting.get()[0]
    return first ? { column: first.id, direction: first.desc ? 'descending' : 'ascending' } : null
  })
  protected readonly value = computed(() => {
    const selection = this.table().atoms.rowSelection.get()
    const selected = Object.keys(selection).filter((id) => selection[id])
    return this.multiple() ? selected : (selected[0] ?? null)
  })
  protected readonly headerColumn = computed(
    () =>
      this.rowHeader() ??
      this.table()
        .getVisibleLeafColumns()
        .find((column) => column.accessorFn !== undefined)?.id,
  )

  protected onSortChange({ value }: DataTableSortChangeEvent) {
    const sorting: SortingState = value
      ? [{ id: value.column, desc: value.direction === 'descending' }]
      : []
    this.table().setSorting(sorting)
  }

  protected onValueChange({ value }: DataTableValueChangeEvent) {
    const ids: string[] = Array.isArray(value) ? value : value == null ? [] : [value]
    this.table().setRowSelection(Object.fromEntries(ids.map((id) => [id, true as const])))
  }
}

/**
 * `flexRenderComponent(DataTableRowCheckbox)` in a column's `cell`: a row's checkbox, named
 * "Select" and the row's header; Shift selects the range.
 */
@Component({
  selector: '[uiDataTableRowCheckbox]',
  imports: [DataTableCheckboxIndicatorPrimitive],
  hostDirectives: [
    {
      directive: DataTableRowCheckboxPrimitive,
      inputs: ['disabled', 'nativeButton', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'data-table-row-checkbox', '[class]': 'computedClass()' },
  template: `
    <span
      hamurDataTableCheckboxIndicator
      data-slot="data-table-checkbox-indicator"
      [class]="indicatorClassName"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="checkClassName"
      >
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </span>
  `,
})
class DataTableRowCheckbox {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly indicatorClassName = checkboxIndicatorClassName
  protected readonly checkClassName = dataTableCheckboxCheckClassName
  protected readonly computedClass = computed(() =>
    cn(checkboxClassName, dataTableCheckboxClassName, this.userClass()),
  )
}

/**
 * `flexRenderComponent(DataTableSelectAllCheckbox)` in a column's `header`: checked, mixed or not,
 * over the rows of the page.
 */
@Component({
  selector: '[uiDataTableSelectAllCheckbox]',
  imports: [DataTableCheckboxIndicatorPrimitive],
  hostDirectives: [
    {
      directive: DataTableSelectAllCheckboxPrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'data-table-select-all-checkbox', '[class]': 'computedClass()' },
  template: `
    <span
      hamurDataTableCheckboxIndicator
      data-slot="data-table-checkbox-indicator"
      [class]="indicatorClassName"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="checkClassName"
      >
        <path d="M20 6 9 17l-5-5" />
      </svg>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="minusClassName"
      >
        <path d="M5 12h14" />
      </svg>
    </span>
  `,
})
class DataTableSelectAllCheckbox {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly indicatorClassName = checkboxIndicatorClassName
  protected readonly checkClassName = dataTableCheckboxCheckClassName
  protected readonly minusClassName = dataTableCheckboxMinusClassName
  protected readonly computedClass = computed(() =>
    cn(checkboxClassName, dataTableCheckboxClassName, this.userClass()),
  )
}

/**
 * A column's header: `flexRenderComponent(DataTableColumnHeader, { inputs: { column, title } })`.
 * Its title, or a menu that sorts the column or hides it when it can.
 */
@Component({
  selector: '[uiDataTableColumnHeader]',
  imports: [
    Button,
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuPortal,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
  ],
  host: { 'data-slot': 'data-table-column-header', '[class]': 'computedClass()' },
  template: `
    @if (column().getCanSort()) {
      <ng-container uiDropdownMenu>
        <button
          uiDropdownMenuTrigger
          uiButton
          [variant]="'ghost'"
          [size]="'sm'"
          [class]="triggerClassName"
        >
          <span>{{ title() }}</span>
          @switch (column().getIsSorted()) {
            @case ('desc') {
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M12 5v14" />
                <path d="m19 12-7 7-7-7" />
              </svg>
            }
            @case ('asc') {
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="m5 12 7-7 7 7" />
                <path d="M12 19V5" />
              </svg>
            }
            @default {
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="m7 15 5 5 5-5" />
                <path d="m7 9 5-5 5 5" />
              </svg>
            }
          }
        </button>
        <ng-template uiDropdownMenuPortal>
          <div uiDropdownMenuContent [align]="'start'">
            <div uiDropdownMenuItem (click)="column().toggleSorting(false)">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="m5 12 7-7 7 7" />
                <path d="M12 19V5" />
              </svg>
              Asc
            </div>
            <div uiDropdownMenuItem (click)="column().toggleSorting(true)">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M12 5v14" />
                <path d="m19 12-7 7-7-7" />
              </svg>
              Desc
            </div>
            @if (column().getCanHide()) {
              <div uiDropdownMenuSeparator></div>
              <div uiDropdownMenuItem (click)="column().toggleVisibility(false)">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path
                    d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"
                  />
                  <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
                  <path
                    d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"
                  />
                  <path d="m2 2 20 20" />
                </svg>
                Hide
              </div>
            }
          </div>
        </ng-template>
      </ng-container>
    } @else {
      {{ title() }}
    }
  `,
})
class DataTableColumnHeader {
  /**
   * A column of the table: the methods the header calls, so that any column fits
   * (`flexRenderComponent` cannot infer a component's type parameters, and TanStack's `Column` is
   * invariant in its row type).
   */
  readonly column = input.required<DataTableColumn>()
  readonly title = input.required<string>()
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly triggerClassName = dataTableColumnHeaderTriggerClassName
  protected readonly computedClass = computed(() =>
    this.column().getCanSort()
      ? cn(dataTableColumnHeaderClassName, this.userClass())
      : cn(this.userClass()),
  )
}

/**
 * `<div uiDataTablePagination [table]="table">`: the selected-row count, the page size, the page
 * number and the page buttons.
 */
@Component({
  selector: '[uiDataTablePagination]',
  imports: [
    Button,
    Pagination,
    Select,
    SelectContent,
    SelectItem,
    SelectPortalPrimitive,
    SelectTrigger,
    SelectValue,
  ],
  host: { 'data-slot': 'data-table-pagination', '[class]': 'computedClass()' },
  template: `
    <div [class]="selectionClassName">
      {{ table().getFilteredSelectedRowModel().rows.length }} of
      {{ table().getFilteredRowModel().rows.length }} row(s) selected.
    </div>
    <nav
      hamurPaginationRoot
      [value]="table().atoms.pagination.get().pageIndex + 1"
      [totalPages]="table().getPageCount()"
      [labels]="labels"
      [class]="controlsClassName"
      (valueChange)="table().setPageIndex($event.value - 1)"
    >
      <div [class]="pageSizeClassName">
        <p [class]="pageSizeLabelClassName">Rows per page</p>
        <ng-container
          uiSelect
          [value]="table().atoms.pagination.get().pageSize"
          (valueChange)="table().setPageSize(+$event.value)"
        >
          <button
            uiSelectTrigger
            [size]="'sm'"
            aria-label="Rows per page"
            [class]="pageSizeTriggerClassName"
          >
            <span uiSelectValue></span>
          </button>
          <ng-template hamurSelectPortal>
            <div uiSelectContent [side]="'top'">
              @for (size of pageSizes; track size) {
                <div uiSelectItem [value]="size">{{ size }}</div>
              }
            </div>
          </ng-template>
        </ng-container>
      </div>
      <div hamurPaginationValue [class]="pageClassName"></div>
      <div [class]="buttonsClassName">
        <button
          hamurPaginationFirst
          uiButton
          [variant]="'outline'"
          [size]="'icon'"
          [class]="edgeButtonClassName"
        >
          <span [class]="labelClassName">Go to first page</span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m11 17-5-5 5-5" />
            <path d="m18 17-5-5 5-5" />
          </svg>
        </button>
        <button
          hamurPaginationPrevious
          uiButton
          [variant]="'outline'"
          [size]="'icon'"
          [class]="buttonClassName"
        >
          <span [class]="labelClassName">Go to previous page</span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <button
          hamurPaginationNext
          uiButton
          [variant]="'outline'"
          [size]="'icon'"
          [class]="buttonClassName"
        >
          <span [class]="labelClassName">Go to next page</span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
        <button
          hamurPaginationLast
          uiButton
          [variant]="'outline'"
          [size]="'icon'"
          [class]="edgeButtonClassName"
        >
          <span [class]="labelClassName">Go to last page</span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m6 17 5-5-5-5" />
            <path d="m13 17 5-5-5-5" />
          </svg>
        </button>
      </div>
    </nav>
  `,
})
class DataTablePagination<TData extends RowData> {
  readonly table = input.required<TanStackTable<DataTableFeatures, TData>>()
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly pageSizes = [10, 20, 25, 30, 40, 50]
  /** shadcn's names of the page buttons, on the headless controls' `aria-label`. */
  protected readonly labels = {
    first: 'Go to first page',
    previous: 'Go to previous page',
    next: 'Go to next page',
    last: 'Go to last page',
  }
  /** The page buttons' visually hidden labels, React's `className="sr-only"`. */
  protected readonly labelClassName = 'sr-only'
  protected readonly selectionClassName = dataTablePaginationSelectionClassName
  protected readonly controlsClassName = dataTablePaginationControlsClassName
  protected readonly pageSizeClassName = dataTablePaginationPageSizeClassName
  protected readonly pageSizeLabelClassName = dataTablePaginationPageSizeLabelClassName
  protected readonly pageSizeTriggerClassName = dataTablePaginationPageSizeTriggerClassName
  protected readonly pageClassName = dataTablePaginationPageClassName
  protected readonly buttonsClassName = dataTablePaginationButtonsClassName
  protected readonly buttonClassName = dataTablePaginationButtonClassName
  protected readonly edgeButtonClassName = dataTablePaginationEdgeButtonClassName
  protected readonly computedClass = computed(() =>
    cn(dataTablePaginationClassName, this.userClass()),
  )
}

/**
 * `<div uiDataTableViewOptions [table]="table">`, an element without a box (React's renders no
 * element of its own): a menu that shows or hides each data column that can hide.
 */
@Component({
  selector: '[uiDataTableViewOptions]',
  imports: [
    Button,
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuLabel,
    DropdownMenuPortal,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
  ],
  host: { style: 'display: contents' },
  template: `
    <ng-container uiDropdownMenu>
      <button
        uiDropdownMenuTrigger
        uiButton
        [variant]="'outline'"
        [size]="'sm'"
        [class]="triggerClassName"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M14 17H5" />
          <path d="M19 7h-9" />
          <circle cx="17" cy="17" r="3" />
          <circle cx="7" cy="7" r="3" />
        </svg>
        View
      </button>
      <ng-template uiDropdownMenuPortal>
        <div uiDropdownMenuContent [align]="'end'" [class]="contentClassName">
          <div uiDropdownMenuGroup>
            <div uiDropdownMenuLabel>Toggle columns</div>
            <div uiDropdownMenuSeparator></div>
            @for (column of columns(); track column.id) {
              <div
                uiDropdownMenuCheckboxItem
                [class]="itemClassName"
                [checked]="column.getIsVisible()"
                (checkedChange)="column.toggleVisibility($any($event.checked))"
              >
                {{ column.id }}
              </div>
            }
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
class DataTableViewOptions<TData extends RowData> {
  readonly table = input.required<TanStackTable<DataTableFeatures, TData>>()

  protected readonly triggerClassName = dataTableViewOptionsTriggerClassName
  protected readonly contentClassName = dataTableViewOptionsContentClassName
  protected readonly itemClassName = dataTableViewOptionsItemClassName
  protected readonly columns = computed(() =>
    this.table()
      .getAllColumns()
      .filter((column) => column.accessorFn !== undefined && column.getCanHide()),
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
