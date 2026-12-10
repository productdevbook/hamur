import type {
  ChangeEventDetails,
  GridListDropPosition,
  GridListLabels,
  GridListLayout,
  GridListMoveDetails,
  GridListOrientation,
} from '@hamur/ui-core'
import type { GridListActionDetails, GridListHighlightDetails } from '@hamur/ui-dom'
import type { PartProps } from '../internals/primitive.svelte'

export interface GridListRootState {
  /** How the rows are laid out. */
  layout: GridListLayout
  /** The orientation of the list layout. */
  orientation: GridListOrientation
  /** Whether several rows can be selected. */
  multiple: boolean
  /** Whether rows can be selected. */
  selectable: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the list has no rows. */
  empty: boolean
  /** Whether a move is pending. */
  moving: boolean
}

export interface GridListRootActions {
  /** Starts a move of the selected rows, or of the focused one. */
  startMove(): void
  /** Drops the moving rows before or after the target; returns whether the move happened. */
  completeMove(target: unknown, position: GridListDropPosition): boolean
  /** Cancels a pending move. */
  cancelMove(): void
}

export type GridListRootChangeEventReason = 'pointer' | 'keyboard'
export type GridListRootChangeEventDetails = ChangeEventDetails<GridListRootChangeEventReason>
export type GridListRootItemMoveEventReason = 'drop' | 'keyboard' | 'none'
export type GridListRootItemMoveEventDetails = ChangeEventDetails<GridListRootItemMoveEventReason>
export type GridListRootHighlightEventDetails = GridListHighlightDetails

export interface GridListRootProps<Value = any> extends PartProps<GridListRootState> {
  /**
   * The selected value. Use when controlled.
   * An array when `multiple` is `true`.
   */
  value?: Value | readonly Value[] | null | undefined
  /** The uncontrolled selected value when the list is initially rendered. */
  defaultValue?: Value | readonly Value[] | null | undefined
  /** Event handler called when the selection changes, once per gesture. */
  onValueChange?: ((value: any, eventDetails: GridListRootChangeEventDetails) => void) | undefined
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
   * Whether the last selected row of a `multiple` list cannot be deselected.
   * @default false
   */
  disallowEmptySelection?: boolean | undefined
  /**
   * Whether a press on a selectable row selects it. With `false`, a press runs the row's
   * `onAction`, and selection is left to the indicator, Space and the keyboard.
   * @default true
   */
  selectOnPress?: boolean | undefined
  /**
   * Custom comparison logic used to determine if an item value matches the current value.
   * Defaults to `Object.is` comparison.
   */
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined
  /**
   * How the rows are laid out: one row per line along `orientation` (`'list'`), or wrapped
   * into columns (`'grid'`).
   * @default 'list'
   */
  layout?: GridListLayout | undefined
  /**
   * The orientation of `layout="list"`. It is not set as `aria-orientation`, which a grid does
   * not take.
   * @default 'vertical'
   */
  orientation?: GridListOrientation | undefined
  /**
   * The column count of `layout="grid"`. Measured from the rendered rows when omitted;
   * required with `virtualized`.
   */
  columns?: number | undefined
  /**
   * Whether the arrow keys wrap from the last row to the first and back.
   * @default false
   */
  loopFocus?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The value of the focused row. When it changes while focus is inside the list, focus moves
   * to that row. It never moves focus into the list.
   */
  highlightedValue?: Value | null | undefined
  /**
   * Event handler called when the current row changes (focus on a row or inside it).
   * `null` when focus leaves the list.
   */
  onHighlightChange?: ((value: Value | null) => void) | undefined
  /** Every item of the list in order, mounted or not. Required with `virtualized`. */
  items?: readonly Value[] | undefined
  /**
   * Whether the app renders only some rows (a virtualizer), each with its `index`.
   * @default false
   */
  virtualized?: boolean | undefined
  /** Converts an item of `items` to its typeahead text. */
  itemToStringLabel?: ((item: Value) => string) | undefined
  /** Whether an item of `items` is disabled, for rows that are not mounted. */
  isItemDisabled?: ((item: Value) => boolean) | undefined
  /**
   * Virtualized only: called when keyboard navigation (or `highlightedValue`) targets a row that
   * is not mounted. Scroll it into view; focus follows when it mounts.
   */
  onItemHighlighted?:
    | ((item: Value, eventDetails: GridListRootHighlightEventDetails) => void)
    | undefined
  /**
   * Whether rows can be moved by dragging, with Ctrl/Cmd+X and Ctrl/Cmd+V, and through
   * `actionsRef`. The app applies the move in `onItemMove`.
   * @default false
   */
  allowMove?: boolean | undefined
  /**
   * Whether a move may happen. A move of a disabled row, onto a disabled row or onto a moved
   * row is refused before this is asked.
   */
  canMove?: ((details: GridListMoveDetails<Value>) => boolean) | undefined
  /** Called with a move. Reorder the data; the list does not reorder itself. */
  onItemMove?:
    | ((
        details: GridListMoveDetails<Value>,
        eventDetails: GridListRootItemMoveEventDetails,
      ) => void)
    | undefined
  /** A ref to start, complete and cancel a move from the app (a context menu's "Move"). */
  actionsRef?: { current: GridListRootActions | null } | undefined
  /**
   * The texts of the status region. `{name}`, `{count}` and `{target}` are replaced; an empty
   * text is not announced.
   */
  labels?: Partial<GridListLabels> | undefined
  id?: string | undefined
}

export interface GridListItemState {
  /** Whether the row is selected. */
  selected: boolean
  /** Whether focus is on the row or inside it. */
  highlighted: boolean
  /** Whether the row should ignore user interaction. */
  disabled: boolean
  /** Whether the row is being moved. */
  moving: boolean
  /** Where a dragged row would land relative to this one. */
  dropTarget: GridListDropPosition | null
  /** Whether the row is being dragged. */
  dragging: boolean
}

export type GridListItemActionDetails = GridListActionDetails

export interface GridListItemProps extends PartProps<GridListItemState> {
  /** A unique value that identifies this row. */
  value: any
  /**
   * Overrides the text that typeahead matches and the announcements read. By default the text
   * of `GridList.ItemText`.
   */
  label?: string | undefined
  /**
   * Whether the component should ignore user interaction. The row stays focusable.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the row can be selected, in a list that is `selectable`.
   * @default true
   */
  selectable?: boolean | undefined
  /** Called when the row is activated: Enter, or a press or Space on a row that does not select. */
  onAction?: ((eventDetails: GridListActionDetails) => void) | undefined
  /** Virtualized only: the position of the row in `items`. */
  index?: number | undefined
  id?: string | undefined
}

export interface GridListItemContentState extends GridListItemState {}

export interface GridListItemContentProps extends PartProps<GridListItemContentState> {}

export interface GridListItemTextState {}

export interface GridListItemTextProps extends PartProps<GridListItemTextState> {
  id?: string | undefined
}

export interface GridListItemDescriptionState {}

export interface GridListItemDescriptionProps extends PartProps<GridListItemDescriptionState> {
  id?: string | undefined
}

export interface GridListItemIndicatorState {
  /** Whether the row is selected. */
  selected: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface GridListItemIndicatorProps extends PartProps<GridListItemIndicatorState> {
  /**
   * Whether to keep the element in the DOM when the row is not selected.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export interface GridListItemHandleState {
  /** Whether the row is being dragged. */
  dragging: boolean
  /** Whether the row is disabled. */
  disabled: boolean
}

export interface GridListItemHandleProps extends PartProps<GridListItemHandleState> {}

export interface GridListGroupState {
  /** Whether the list is disabled. */
  disabled: boolean
}

export interface GridListGroupProps extends PartProps<GridListGroupState> {}

export interface GridListGroupLabelState {}

export interface GridListGroupLabelProps extends PartProps<GridListGroupLabelState> {
  id?: string | undefined
}

export interface GridListEmptyState {}

export interface GridListEmptyProps extends PartProps<GridListEmptyState> {}
