import type {
  ChangeEventDetails,
  DataTableLabels,
  DataTableSort,
  DataTableSortDirection,
} from '@hamur/ui-core'
import type { DataTableActionDetails, DataTableHighlightDetails } from '@hamur/ui-dom'
import type { TransitionStatus } from '../internals/internals.svelte'
import type { HTMLTableAttributes, HTMLTdAttributes, HTMLThAttributes } from 'svelte/elements'
import type { PartProps } from '../internals/primitive.svelte'

export interface DataTableRootState {
  /** Whether the table is an interactive grid. */
  grid: boolean
  /** Whether rows can be selected. */
  selectable: boolean
  /** Whether several rows can be selected. */
  multiple: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the body has no rows. */
  empty: boolean
  /** Whether a sort is set. */
  sorted: boolean
}

export type DataTableRootChangeEventReason = 'pointer' | 'keyboard'
export type DataTableRootChangeEventDetails = ChangeEventDetails<DataTableRootChangeEventReason>
export type DataTableRootSortChangeEventReason = 'trigger-press'
export type DataTableRootSortChangeEventDetails =
  ChangeEventDetails<DataTableRootSortChangeEventReason>
export type DataTableRootHighlightEventDetails = DataTableHighlightDetails

export interface DataTableRootProps<Value = any>
  extends PartProps<DataTableRootState>, Omit<HTMLTableAttributes, keyof PartProps> {
  /**
   * Whether the table is an interactive grid: `role="grid"`, cell focus, the grid keys and one
   * tab stop. A native table otherwise.
   * @default false
   */
  grid?: boolean | undefined
  /** The current sort: a column and its direction, or `null`. Use when controlled. */
  sort?: DataTableSort | undefined
  /** The uncontrolled sort when the table is initially rendered. */
  defaultSort?: DataTableSort | undefined
  /** Event handler called when a `DataTable.SortTrigger` is pressed. The app sorts its rows. */
  onSortChange?:
    | ((sort: DataTableSort, eventDetails: DataTableRootSortChangeEventDetails) => void)
    | undefined
  /**
   * Whether the sort cycle returns to unsorted after the second direction. With `false` it
   * alternates between the two directions.
   * @default true
   */
  allowUnsorted?: boolean | undefined
  /**
   * The selected rows. Use when controlled.
   * An array when `multiple` is `true`.
   */
  value?: Value | readonly Value[] | null | undefined
  /** The uncontrolled selected rows when the table is initially rendered. */
  defaultValue?: Value | readonly Value[] | null | undefined
  /** Event handler called when the selection changes, once per gesture. */
  onValueChange?: ((value: any, eventDetails: DataTableRootChangeEventDetails) => void) | undefined
  /**
   * Whether rows can be selected at all.
   * @default false
   */
  selectable?: boolean | undefined
  /**
   * Whether several rows can be selected.
   * @default false
   */
  multiple?: boolean | undefined
  /**
   * Whether the gesture that would clear the last selected row is refused.
   * @default false
   */
  disallowEmptySelection?: boolean | undefined
  /**
   * Whether a press on a selectable row outside its controls selects it. Otherwise a press runs
   * the row's `onAction` in grid mode and does nothing in table mode.
   * @default false
   */
  selectOnPress?: boolean | undefined
  /**
   * Custom comparison logic used to determine if a row value matches a selected value.
   * Defaults to `Object.is` comparison.
   */
  isRowEqualToValue?: ((row: Value, value: Value) => boolean) | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Every body row's value in order, rendered or not: for `virtualized`, and for select-all and
   * ranges over rows that are not rendered.
   */
  rows?: readonly Value[] | undefined
  /**
   * Whether the app renders only some body rows (a virtualizer), each with its `index`.
   * @default false
   */
  virtualized?: boolean | undefined
  /** Whether a value of `rows` is disabled, for rows that are not rendered. */
  isRowDisabled?: ((row: Value) => boolean) | undefined
  /**
   * Virtualized grid only: called when a key targets a row that is not rendered. Scroll it into
   * view; focus lands on the same column once it mounts.
   */
  onRowHighlighted?:
    | ((row: Value, eventDetails: DataTableRootHighlightEventDetails) => void)
    | undefined
  /**
   * The number of columns the table has, rendered or not. Writes `aria-colcount`, and
   * `aria-colindex` from each cell's `columnIndex`.
   */
  columnCount?: number | undefined
  /**
   * The texts of the status region and the checkboxes. `{column}`, `{name}` and `{count}` are
   * replaced; an empty text is not announced.
   */
  labels?: Partial<DataTableLabels> | undefined
}

export interface DataTableCaptionState {}

export interface DataTableCaptionProps extends PartProps<DataTableCaptionState> {
  id?: string | undefined
}

export interface DataTableHeaderState {}

export interface DataTableHeaderProps extends PartProps<DataTableHeaderState> {}

export interface DataTableBodyState {}

export interface DataTableBodyProps extends PartProps<DataTableBodyState> {}

export interface DataTableFooterState {}

export interface DataTableFooterProps extends PartProps<DataTableFooterState> {}

export interface DataTableRowState {
  /** Whether the row is selected. */
  selected: boolean
  /** Whether the row should ignore user interaction. */
  disabled: boolean
  /** Whether focus is in one of the row's cells (grid mode). */
  highlighted: boolean
}

export type DataTableRowActionDetails = DataTableActionDetails

export interface DataTableRowProps extends PartProps<DataTableRowState> {
  /**
   * A unique value that identifies this row. Required in `DataTable.Body`; header and footer
   * rows take none.
   */
  value?: any
  /** The row's name in the announcements, when it has no `DataTable.RowHeader`. */
  label?: string | undefined
  /**
   * Whether the component should ignore user interaction. In grid mode the row stays focusable.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the row can be selected, in a table that is `selectable`.
   * @default true
   */
  selectable?: boolean | undefined
  /**
   * Grid mode only: called when the row is activated (Enter on a cell without controls, or a
   * press that does not select).
   */
  onAction?: ((eventDetails: DataTableActionDetails) => void) | undefined
  /** Virtualized only: the position of the row in `rows`. */
  index?: number | undefined
}

export interface DataTableColumnHeaderState {
  /** Whether the header holds a sort trigger. */
  sortable: boolean
  /** The direction of the column's sort, `null` while another column or none is sorted. */
  sortDirection: DataTableSortDirection | null
  /** Whether focus is on the header or inside it (grid mode). */
  highlighted: boolean
}

export interface DataTableColumnHeaderProps
  extends PartProps<DataTableColumnHeaderState>, Omit<HTMLThAttributes, keyof PartProps> {
  /** The number of columns the cell spans. */
  colSpan?: number | undefined
  /** The number of rows the cell spans. */
  rowSpan?: number | undefined
  /**
   * The column's key: the header carries `aria-sort` while the root's `sort.column` equals it,
   * and its `DataTable.SortTrigger` sorts by it.
   */
  column?: string | undefined
  /**
   * The column's name in the sort announcement. By default the text of its sort trigger, else
   * its own text.
   */
  label?: string | undefined
  /**
   * The 0-based position of the column among all columns, rendered or not. Written as
   * `aria-colindex` when the root has `columnCount`.
   */
  columnIndex?: number | undefined
}

export interface DataTableRowHeaderState extends DataTableCellState {}

export interface DataTableRowHeaderProps
  extends PartProps<DataTableRowHeaderState>, Omit<HTMLThAttributes, keyof PartProps> {
  /** The number of columns the cell spans. */
  colSpan?: number | undefined
  /** The number of rows the cell spans. */
  rowSpan?: number | undefined
  /**
   * The 0-based position of the cell's column among all columns, rendered or not. Written as
   * `aria-colindex` when the root has `columnCount`.
   */
  columnIndex?: number | undefined
  id?: string | undefined
}

export interface DataTableCellState {
  /** Whether the cell's row is selected. */
  selected: boolean
  /** Whether the cell's row is disabled. */
  disabled: boolean
  /** Whether focus is on the cell or inside it (grid mode). */
  highlighted: boolean
}

export interface DataTableCellProps
  extends PartProps<DataTableCellState>, Omit<HTMLTdAttributes, keyof PartProps> {
  /** The number of columns the cell spans. */
  colSpan?: number | undefined
  /** The number of rows the cell spans. */
  rowSpan?: number | undefined
  /**
   * The 0-based position of the cell's column among all columns, rendered or not. Written as
   * `aria-colindex` when the root has `columnCount`.
   */
  columnIndex?: number | undefined
}

export interface DataTableSortTriggerState {
  /** The direction of the column's sort, `null` while another column or none is sorted. */
  sortDirection: DataTableSortDirection | null
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface DataTableSortTriggerProps extends PartProps<DataTableSortTriggerState> {
  /**
   * The direction a press sorts an unsorted column in.
   * @default 'ascending'
   */
  firstDirection?: DataTableSortDirection | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface DataTableSortIndicatorState {
  /** The direction of the column's sort, `null` while another column or none is sorted. */
  sortDirection: DataTableSortDirection | null
}

export interface DataTableSortIndicatorProps extends PartProps<DataTableSortIndicatorState> {}

export interface DataTableCheckboxState {
  /** Whether the checkbox is ticked. */
  checked: boolean
  /** Whether some but not all rows are selected (the select-all checkbox only). */
  indeterminate: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface DataTableRowCheckboxState extends DataTableCheckboxState {}

export interface DataTableRowCheckboxProps extends PartProps<DataTableRowCheckboxState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `true` if the rendered element is a native button.
   * @default false
   */
  nativeButton?: boolean | undefined
  id?: string | undefined
}

export interface DataTableSelectAllCheckboxState extends DataTableCheckboxState {}

export interface DataTableSelectAllCheckboxProps extends PartProps<DataTableSelectAllCheckboxState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `true` if the rendered element is a native button.
   * @default false
   */
  nativeButton?: boolean | undefined
}

export interface DataTableCheckboxIndicatorState extends DataTableCheckboxState {
  /** The transition status of the component. */
  transitionStatus: TransitionStatus
}

export interface DataTableCheckboxIndicatorProps extends PartProps<DataTableCheckboxIndicatorState> {
  /**
   * Whether to keep the element in the DOM when the checkbox is not checked.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export interface DataTableEmptyState {}

export interface DataTableEmptyProps extends PartProps<DataTableEmptyState> {}
