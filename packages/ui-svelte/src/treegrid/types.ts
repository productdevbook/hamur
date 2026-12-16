import type {
  ChangeEventDetails,
  DataTableSort,
  DataTableSortDirection,
  TreeCascadeValue,
  TreeRow,
  TreegridLabels,
} from '@hamur/ui-core'
import type {
  TreegridActionDetails,
  TreegridExpandedChangeExtra,
  TreegridHighlightDetails,
  TreegridLoadChildrenOptions,
} from '@hamur/ui-dom/treegrid'
import type { Snippet } from 'svelte'
import type { TransitionStatus } from '../internals/internals.svelte'
import type { HTMLTableAttributes, HTMLTdAttributes, HTMLThAttributes } from 'svelte/elements'
import type { PartProps } from '../internals/primitive.svelte'

export interface TreegridRootState {
  /** Whether rows can be selected. */
  selectable: boolean
  /** Whether several rows can be selected. */
  multiple: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether there are no rows. */
  empty: boolean
  /** Whether a sort is set. */
  sorted: boolean
}

export type TreegridRootChangeEventReason = 'pointer' | 'keyboard'
export type TreegridRootChangeEventDetails = ChangeEventDetails<TreegridRootChangeEventReason>
export type TreegridRootExpandedChangeEventReason = 'pointer' | 'keyboard'
export type TreegridRootExpandedChangeEventDetails =
  ChangeEventDetails<TreegridRootExpandedChangeEventReason> & TreegridExpandedChangeExtra
export type TreegridRootSortChangeEventReason = 'trigger-press'
export type TreegridRootSortChangeEventDetails =
  ChangeEventDetails<TreegridRootSortChangeEventReason>
export type TreegridRootHighlightEventDetails = TreegridHighlightDetails

export interface TreegridRootProps<Item = any>
  extends PartProps<TreegridRootState>, Omit<HTMLTableAttributes, keyof PartProps> {
  /** The top-level items of the tree. */
  items: readonly Item[]
  /**
   * The children of an item: an array, `null` when they are not loaded yet (`loadChildren` loads
   * them), or `undefined` for a leaf.
   */
  getItemChildren?: ((item: Item) => readonly Item[] | null | undefined) | undefined
  /** The name of an item, for typeahead and the announcements when its row header has no text. */
  itemToStringLabel?: ((item: Item) => string) | undefined
  /** The string form of an item, which keys the rows `Treegrid.Body` renders. */
  itemToStringValue?: ((item: Item) => string) | undefined
  /**
   * Custom comparison logic used to determine if an item matches a selected or expanded value.
   * Defaults to `Object.is` comparison.
   */
  isItemEqualToValue?: ((item: Item, value: Item) => boolean) | undefined
  /**
   * Whether an item is disabled; its descendants are too. A disabled row takes focus and moves,
   * and does not expand, select or act.
   */
  isItemDisabled?: ((item: Item) => boolean) | undefined
  /** Whether an item can be selected, in a treegrid that is `selectable`. */
  isItemSelectable?: ((item: Item) => boolean) | undefined
  /** The expanded items. Use when controlled. */
  expanded?: readonly Item[] | undefined
  /** The uncontrolled expanded items when the treegrid is initially rendered. */
  defaultExpanded?: readonly Item[] | undefined
  /** Event handler called when a row expands or collapses. */
  onExpandedChange?:
    | ((expanded: Item[], eventDetails: TreegridRootExpandedChangeEventDetails) => void)
    | undefined
  /**
   * Whether a press on a parent row outside its controls toggles it.
   * @default false
   */
  expandOnPress?: boolean | undefined
  /**
   * Loads the children of an item whose `getItemChildren` is `null`, when it is first expanded.
   * The row is busy meanwhile; a collapse aborts the load through `signal`.
   */
  loadChildren?:
    | ((item: Item, options: TreegridLoadChildrenOptions) => Promise<readonly Item[] | void>)
    | undefined
  /** Called when `loadChildren` fails. */
  onLoadChildrenError?: ((item: Item, error: unknown) => void) | undefined
  /**
   * The selected items. Use when controlled.
   * An array when `multiple` is `true`.
   */
  value?: Item | readonly Item[] | null | undefined
  /** The uncontrolled selected items when the treegrid is initially rendered. */
  defaultValue?: Item | readonly Item[] | null | undefined
  /** Event handler called when the selection changes, once per gesture. */
  onValueChange?: ((value: any, eventDetails: TreegridRootChangeEventDetails) => void) | undefined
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
   * Whether a press on a selectable row outside its controls selects it. Otherwise a press runs
   * the row's `onAction`.
   * @default true
   */
  selectOnPress?: boolean | undefined
  /**
   * Whether the gesture that would clear the last selected row is refused.
   * @default false
   */
  disallowEmptySelection?: boolean | undefined
  /**
   * With `multiple`: whether checking a parent checks its descendants, and a parent whose
   * descendants are partly checked shows mixed. A row is selected only when fully checked.
   * @default false
   */
  cascade?: boolean | undefined
  /**
   * With `cascade`: which checked items the value holds.
   * @default 'all'
   */
  cascadeValue?: TreeCascadeValue | undefined
  /** The current sort: a column and its direction, or `null`. Use when controlled. */
  sort?: DataTableSort | undefined
  /** The uncontrolled sort when the treegrid is initially rendered. */
  defaultSort?: DataTableSort | undefined
  /** Event handler called when a `Treegrid.SortTrigger` is pressed. The app orders its items. */
  onSortChange?:
    | ((sort: DataTableSort, eventDetails: TreegridRootSortChangeEventDetails) => void)
    | undefined
  /**
   * Whether the app renders only some visible rows (a virtualizer), each with its `index`.
   * @default false
   */
  virtualized?: boolean | undefined
  /**
   * Virtualized only: called when a key targets a row that is not rendered. Scroll it into view;
   * focus lands on it once it mounts.
   */
  onRowHighlighted?:
    | ((item: Item, eventDetails: TreegridRootHighlightEventDetails) => void)
    | undefined
  /**
   * The number of columns the treegrid has, rendered or not. Writes `aria-colcount`, and
   * `aria-colindex` from each cell's `columnIndex`.
   */
  columnCount?: number | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The texts of the status region and the checkboxes. `{name}`, `{column}` and `{count}` are
   * replaced; an empty text is not announced.
   */
  labels?: Partial<TreegridLabels> | undefined
}

export interface TreegridCaptionState {}

export interface TreegridCaptionProps extends PartProps<TreegridCaptionState> {
  id?: string | undefined
}

export interface TreegridHeaderState {}

export interface TreegridHeaderProps extends PartProps<TreegridHeaderState> {}

export interface TreegridBodyState {}

export interface TreegridBodyProps extends Omit<PartProps<TreegridBodyState>, 'children'> {
  /**
   * Called once with the visible rows in order; render each one's `Treegrid.Row` in an `{#each}`,
   * and other children such as `Treegrid.Empty` or a Virtualizer beside it.
   */
  children?: Snippet<[rows: readonly TreeRow[]]> | undefined
}

export interface TreegridFooterState {}

export interface TreegridFooterProps extends PartProps<TreegridFooterState> {}

export interface TreegridRowState {
  /** Whether the row is expanded. */
  expanded: boolean
  /** Whether the row has no children. */
  leaf: boolean
  /** The row's level in the tree, from 1; 0 in the header and footer. */
  level: number
  /** Whether the row is selected. */
  selected: boolean
  /** Whether the row should ignore user interaction. */
  disabled: boolean
  /** Whether focus is on the row or in one of its cells. */
  highlighted: boolean
  /** Whether the row's children are loading. */
  loading: boolean
  /** Whether loading the row's children failed. */
  loadError: boolean
}

export type TreegridRowActionDetails = TreegridActionDetails

export interface TreegridRowProps extends PartProps<TreegridRowState> {
  /**
   * The visible row `Treegrid.Body`'s snippet gives. Required in the body; header and footer
   * rows take none.
   */
  row?: TreeRow<any> | undefined
  /**
   * The row's name for typeahead and the announcements. By default the text of its
   * `Treegrid.RowHeader`.
   */
  label?: string | undefined
  /**
   * Called when the row is activated: Enter on the row or on a cell without controls, or a press
   * that does not select.
   */
  onAction?: ((eventDetails: TreegridActionDetails) => void) | undefined
  /** Virtualized only: the position of the row among the visible rows. */
  index?: number | undefined
}

export interface TreegridColumnHeaderState {
  /** Whether the header holds a sort trigger. */
  sortable: boolean
  /** The direction of the column's sort, `null` while another column or none is sorted. */
  sortDirection: DataTableSortDirection | null
  /** Whether focus is on the header or inside it. */
  highlighted: boolean
}

export interface TreegridColumnHeaderProps
  extends PartProps<TreegridColumnHeaderState>, Omit<HTMLThAttributes, keyof PartProps> {
  /** The number of columns the cell spans. */
  colSpan?: number | undefined
  /** The number of rows the cell spans. */
  rowSpan?: number | undefined
  /**
   * The column's key: the header carries `aria-sort` while the root's `sort.column` equals it,
   * and its `Treegrid.SortTrigger` sorts by it.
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

export interface TreegridRowHeaderState extends TreegridCellState {}

export interface TreegridRowHeaderProps
  extends PartProps<TreegridRowHeaderState>, Omit<HTMLThAttributes, keyof PartProps> {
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

export interface TreegridCellState {
  /** Whether the cell's row is selected. */
  selected: boolean
  /** Whether the cell's row is disabled. */
  disabled: boolean
  /** Whether focus is on the cell or inside it. */
  highlighted: boolean
}

export interface TreegridCellProps
  extends PartProps<TreegridCellState>, Omit<HTMLTdAttributes, keyof PartProps> {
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

export interface TreegridRowToggleState {
  /** Whether the row is expanded. */
  expanded: boolean
  /** Whether the row has no children. */
  leaf: boolean
  /** Whether the row's children are loading. */
  loading: boolean
}

export interface TreegridRowToggleProps extends PartProps<TreegridRowToggleState> {
  /**
   * Whether to render the toggle on leaf rows too, to align them.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export interface TreegridSortTriggerState {
  /** The direction of the column's sort, `null` while another column or none is sorted. */
  sortDirection: DataTableSortDirection | null
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface TreegridSortTriggerProps extends PartProps<TreegridSortTriggerState> {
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

export interface TreegridSortIndicatorState {
  /** The direction of the column's sort, `null` while another column or none is sorted. */
  sortDirection: DataTableSortDirection | null
}

export interface TreegridSortIndicatorProps extends PartProps<TreegridSortIndicatorState> {}

export interface TreegridCheckboxState {
  /** Whether the checkbox is ticked. */
  checked: boolean
  /** Whether some but not all rows are selected (the select-all checkbox only). */
  indeterminate: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface TreegridRowCheckboxState extends TreegridCheckboxState {}

export interface TreegridRowCheckboxProps extends PartProps<TreegridRowCheckboxState> {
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

export interface TreegridSelectAllCheckboxState extends TreegridCheckboxState {}

export interface TreegridSelectAllCheckboxProps extends PartProps<TreegridSelectAllCheckboxState> {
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

export interface TreegridCheckboxIndicatorState extends TreegridCheckboxState {
  /** The transition status of the component. */
  transitionStatus: TransitionStatus
}

export interface TreegridCheckboxIndicatorProps extends PartProps<TreegridCheckboxIndicatorState> {
  /**
   * Whether to keep the element in the DOM when the checkbox is not checked.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export interface TreegridEmptyState {}

export interface TreegridEmptyProps extends PartProps<TreegridEmptyState> {}
