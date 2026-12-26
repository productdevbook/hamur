import { Component, Directive, computed, input, output } from '@angular/core'
import {
  DataTableBody as DataTableBodyPrimitive,
  DataTableCaption as DataTableCaptionPrimitive,
  DataTableCell as DataTableCellPrimitive,
  DataTableCheckboxIndicator as DataTableCheckboxIndicatorPrimitive,
  DataTableColumnHeader as DataTableColumnHeaderPrimitive,
  DataTableEmpty as DataTableEmptyPrimitive,
  DataTableFooter as DataTableFooterPrimitive,
  DataTableHeader as DataTableHeaderPrimitive,
  DataTableRoot as DataTableRootPrimitive,
  DataTableRow as DataTableRowPrimitive,
  DataTableRowCheckbox as DataTableRowCheckboxPrimitive,
  DataTableRowHeader as DataTableRowHeaderPrimitive,
  DataTableSelectAllCheckbox as DataTableSelectAllCheckboxPrimitive,
  DataTableSortIndicator as DataTableSortIndicatorPrimitive,
  DataTableSortTrigger as DataTableSortTriggerPrimitive,
} from '@hamur/ui-angular/data-table'
import {
  PaginationFirst,
  PaginationLast,
  PaginationNext,
  PaginationPageSize,
  PaginationPrevious,
  PaginationRoot as PaginationRootPrimitive,
  PaginationValue,
} from '@hamur/ui-angular/pagination'
import { checkboxClassName, checkboxIndicatorClassName } from '../../styles/checkbox.ts'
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
} from '../../styles/data-table.ts'
import {
  tableBodyClassName,
  tableCellClassName,
  tableClassName,
  tableFooterClassName,
  tableHeadClassName,
  tableHeaderClassName,
  tableRowClassName,
} from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'
import { Button, buttonVariants } from '../button/button.ts'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../dropdown-menu/dropdown-menu.ts'

type ClassValue = Parameters<typeof cn>[number]

/**
 * `<div uiDataTableContainer>`: the bordered, horizontally scrolling box around the table. A
 * directive cannot wrap its host, and the table's parts need the Root as their ancestor, so the
 * container and the `<table uiDataTable>` are two elements.
 */
@Directive({
  selector: '[uiDataTableContainer]',
  host: { 'data-slot': 'data-table-container', '[class]': 'computedClass()' },
})
class DataTableContainer {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(dataTableClassName, this.userClass()))
}

/**
 * `<table uiDataTable [sort]="sort" (sortChange)="…">`: a native table on the headless Root. The
 * inputs and outputs are the Root's: the app holds `sort` and the selection, and orders, filters
 * and pages its own rows.
 */
@Directive({
  selector: '[uiDataTable]',
  hostDirectives: [
    {
      directive: DataTableRootPrimitive,
      inputs: [
        'sort',
        'defaultSort',
        'allowUnsorted',
        'value',
        'defaultValue',
        'selectable',
        'multiple',
        'disallowEmptySelection',
        'selectOnPress',
        'disabled',
        'rows',
        'labels',
        'isRowEqualToValue',
        'isRowDisabled',
        'className',
        'styleFn',
        'grid',
        'virtualized',
        'columnCount',
      ],
      outputs: ['sortChange', 'valueChange', 'rowHighlighted'],
    },
  ],
  host: { 'data-slot': 'data-table', '[class]': 'computedClass()' },
})
class DataTable {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tableClassName, this.userClass()))
}

/** `<caption uiDataTableCaption>`: the table's title, below the rows. */
@Directive({
  selector: '[uiDataTableCaption]',
  hostDirectives: [
    { directive: DataTableCaptionPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'data-table-caption', '[class]': 'computedClass()' },
})
class DataTableCaption {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(dataTableCaptionClassName, this.userClass()))
}

@Directive({
  selector: '[uiDataTableHeader]',
  hostDirectives: [{ directive: DataTableHeaderPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'data-table-header', '[class]': 'computedClass()' },
})
class DataTableHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tableHeaderClassName, this.userClass()))
}

@Directive({
  selector: '[uiDataTableBody]',
  hostDirectives: [{ directive: DataTableBodyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'data-table-body', '[class]': 'computedClass()' },
})
class DataTableBody {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tableBodyClassName, this.userClass()))
}

@Directive({
  selector: '[uiDataTableFooter]',
  hostDirectives: [{ directive: DataTableFooterPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'data-table-footer', '[class]': 'computedClass()' },
})
class DataTableFooter {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tableFooterClassName, this.userClass()))
}

@Directive({
  selector: '[uiDataTableRow]',
  hostDirectives: [
    {
      directive: DataTableRowPrimitive,
      inputs: [
        'value',
        'label',
        'disabled',
        'selectable',
        'index',
        'onAction',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'data-table-row', '[class]': 'computedClass()' },
})
class DataTableRow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(tableRowClassName, dataTableRowClassName, this.userClass()),
  )
}

/** `<th uiDataTableColumnHeader column="email">`: carries `aria-sort` while the root sorts by it. */
@Directive({
  selector: '[uiDataTableColumnHeader]',
  hostDirectives: [
    {
      directive: DataTableColumnHeaderPrimitive,
      inputs: ['columnIndex', 'column', 'label', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'data-table-column-header', '[class]': 'computedClass()' },
})
class DataTableColumnHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tableHeadClassName, this.userClass()))
}

/** `<button uiDataTableSortTrigger>Email</button>`: sorts its column; the arrow shows the direction. */
@Component({
  selector: '[uiDataTableSortTrigger]',
  imports: [DataTableSortIndicatorPrimitive],
  hostDirectives: [
    {
      directive: DataTableSortTriggerPrimitive,
      inputs: ['firstDirection', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'data-table-sort-trigger', '[class]': 'computedClass()' },
  template: `
    <ng-content />
    <span
      hamurDataTableSortIndicator
      data-slot="data-table-sort-indicator"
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
        [attr.class]="unsortedClassName"
      >
        <path d="m7 15 5 5 5-5" />
        <path d="m7 9 5-5 5 5" />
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
        [attr.class]="ascendingClassName"
      >
        <path d="m5 12 7-7 7 7" />
        <path d="M12 19V5" />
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
        [attr.class]="descendingClassName"
      >
        <path d="M12 5v14" />
        <path d="m19 12-7 7-7-7" />
      </svg>
    </span>
  `,
})
class DataTableSortTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly indicatorClassName = dataTableSortIndicatorClassName
  protected readonly unsortedClassName = dataTableSortUnsortedClassName
  protected readonly ascendingClassName = dataTableSortAscendingClassName
  protected readonly descendingClassName = dataTableSortDescendingClassName
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'sm' }),
      dataTableSortTriggerClassName,
      this.userClass(),
    ),
  )
}

/** `<th uiDataTableRowHeader>`: the cell that names its row. */
@Directive({
  selector: '[uiDataTableRowHeader]',
  hostDirectives: [
    {
      directive: DataTableRowHeaderPrimitive,
      inputs: ['columnIndex', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'data-table-row-header', '[class]': 'computedClass()' },
})
class DataTableRowHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(tableCellClassName, dataTableRowHeaderClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiDataTableCell]',
  hostDirectives: [
    { directive: DataTableCellPrimitive, inputs: ['columnIndex', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'data-table-cell', '[class]': 'computedClass()' },
})
class DataTableCell {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tableCellClassName, this.userClass()))
}

/** `<tr uiDataTableEmpty [colSpan]="3">No results.</tr>`: shown while the body has no rows. */
@Component({
  selector: '[uiDataTableEmpty]',
  imports: [DataTableCellPrimitive],
  hostDirectives: [{ directive: DataTableEmptyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'data-table-empty', '[class]': 'computedClass()' },
  template: `
    <td
      hamurDataTableCell
      [colSpan]="colSpan()"
      data-slot="data-table-cell"
      [class]="cellClassName"
    >
      <ng-content />
    </td>
  `,
})
class DataTableEmpty {
  readonly colSpan = input<number | undefined>(undefined)
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly cellClassName = cn(tableCellClassName, dataTableEmptyClassName)
  protected readonly computedClass = computed(() => cn(tableRowClassName, this.userClass()))
}

/**
 * `<button uiDataTableRowCheckbox>` in a row's first cell: named "Select" and the row's header;
 * Shift selects the range.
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
 * `<button uiDataTableSelectAllCheckbox>` in the header: checked, mixed or not, over the rows of
 * the page.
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
 * `<nav uiDataTablePagination [itemCount]="n" [pageSize]="5" [value]="page" (valueChange)="…">`:
 * the page buttons, the page number and, with `pageSizeOptions`, the page size, on the headless
 * Pagination; its inputs and outputs are the Root's. An element with the `selection` attribute is
 * the text before the controls, such as "2 of 12 row(s) selected."
 */
@Component({
  selector: '[uiDataTablePagination]',
  imports: [
    Button,
    PaginationFirst,
    PaginationLast,
    PaginationNext,
    PaginationPageSize,
    PaginationPrevious,
    PaginationValue,
  ],
  hostDirectives: [
    {
      directive: PaginationRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'pageSize',
        'defaultPageSize',
        'totalPages',
        'itemCount',
        'siblingCount',
        'boundaryCount',
        'fixedItems',
        'hasNextPage',
        'disabled',
        'labels',
        'getPageHref',
        'className',
        'styleFn',
        'focusMode',
        'orientation',
        'loopFocus',
      ],
      outputs: ['valueChange', 'pageSizeChange'],
    },
  ],
  host: { 'data-slot': 'data-table-pagination', '[class]': 'computedClass()' },
  template: `
    <div [class]="selectionClassName"><ng-content select="[selection]" /></div>
    <div [class]="controlsClassName">
      @if (pageSizeOptions(); as options) {
        <label [class]="pageSizeClassName">
          <span [class]="pageSizeLabelClassName">Rows per page</span>
          <select
            hamurPaginationPageSize
            [options]="options"
            [class]="pageSizeSelectClassName"
          ></select>
        </label>
      }
      <span hamurPaginationValue [class]="pageClassName"></span>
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
    </div>
  `,
})
class DataTablePagination {
  readonly pageSizeOptions = input<readonly number[] | undefined>(undefined)
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  /** The page buttons' visually hidden labels, React's `className="sr-only"`. */
  protected readonly labelClassName = 'sr-only'
  protected readonly selectionClassName = dataTablePaginationSelectionClassName
  protected readonly controlsClassName = dataTablePaginationControlsClassName
  protected readonly pageSizeClassName = dataTablePaginationPageSizeClassName
  protected readonly pageSizeLabelClassName = dataTablePaginationPageSizeLabelClassName
  protected readonly pageSizeSelectClassName = dataTablePaginationPageSizeSelectClassName
  protected readonly pageClassName = dataTablePaginationPageClassName
  protected readonly buttonsClassName = dataTablePaginationButtonsClassName
  protected readonly buttonClassName = dataTablePaginationButtonClassName
  protected readonly edgeButtonClassName = dataTablePaginationEdgeButtonClassName
  protected readonly computedClass = computed(() =>
    cn(dataTablePaginationClassName, this.userClass()),
  )
}

interface DataTableViewOptionsColumn {
  value: string
  label: string
}

/**
 * `<div uiDataTableViewOptions [columns]="columns" [visible]="visible" (visibleChange)="…">`, an
 * element without a box: a menu that shows or hides columns. It holds no state: `visible` lists the
 * values of the shown columns and `visibleChange` emits the next list, in the order of `columns`.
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
            @for (column of columns(); track column.value) {
              <div
                uiDropdownMenuCheckboxItem
                [checked]="visible().includes(column.value)"
                (checkedChange)="toggle(column.value, $any($event.checked))"
              >
                {{ column.label }}
              </div>
            }
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
class DataTableViewOptions {
  readonly columns = input.required<readonly DataTableViewOptionsColumn[]>()
  readonly visible = input.required<readonly string[]>()
  readonly visibleChange = output<string[]>()

  protected readonly triggerClassName = dataTableViewOptionsTriggerClassName
  protected readonly contentClassName = dataTableViewOptionsContentClassName

  protected toggle(value: string, checked: boolean) {
    this.visibleChange.emit(
      this.columns()
        .map((column) => column.value)
        .filter((entry) => (entry === value ? checked : this.visible().includes(entry))),
    )
  }
}

/** Every part of the data table, for `imports: [DataTable]`. */
const DataTableParts = [
  DataTableContainer,
  DataTable,
  DataTableCaption,
  DataTableHeader,
  DataTableBody,
  DataTableFooter,
  DataTableRow,
  DataTableColumnHeader,
  DataTableSortTrigger,
  DataTableRowHeader,
  DataTableCell,
  DataTableEmpty,
  DataTableRowCheckbox,
  DataTableSelectAllCheckbox,
  DataTablePagination,
  DataTableViewOptions,
] as const

export {
  DataTable,
  DataTableBody,
  DataTableCaption,
  DataTableCell,
  DataTableColumnHeader,
  DataTableContainer,
  DataTableEmpty,
  DataTableFooter,
  DataTableHeader,
  DataTablePagination,
  DataTableParts,
  DataTableRow,
  DataTableRowCheckbox,
  DataTableRowHeader,
  DataTableSelectAllCheckbox,
  DataTableSortTrigger,
  DataTableViewOptions,
}
