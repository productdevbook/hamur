import type { Snippet } from 'svelte'
import type {
  ChangeEventDetails,
  RepeaterButtonState as CoreRepeaterButtonState,
  RepeaterCanMove,
  RepeaterChangeDetails,
  RepeaterChangeEventReason,
  RepeaterDragActivator,
  RepeaterHandleState as CoreRepeaterHandleState,
  RepeaterItemState as CoreRepeaterItemState,
  RepeaterKey,
  RepeaterLabels,
  RepeaterListState as CoreRepeaterListState,
  RepeaterMoveButtonState as CoreRepeaterMoveButtonState,
  RepeaterMoveTarget,
  RepeaterOrientation,
  RepeaterRootState as CoreRepeaterRootState,
  RepeaterRow,
  RepeaterActions,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export interface RepeaterRootState extends CoreRepeaterRootState {}

export type RepeaterRootActions<Item = any> = RepeaterActions<Item>
export type RepeaterRootLabels = RepeaterLabels
export type RepeaterRootChangeEventReason = RepeaterChangeEventReason
export type RepeaterRootChangeEventCustomProperties<Item = any> = RepeaterChangeDetails<Item>
export type RepeaterRootChangeEventDetails<Item = any> =
  ChangeEventDetails<RepeaterRootChangeEventReason> & RepeaterChangeDetails<Item>

export interface RepeaterRootProps<Item = any> extends PartProps<RepeaterRootState> {
  /** The items, one for each row, in order. Use when controlled. */
  value?: readonly Item[] | undefined
  /** The items when the component is initially rendered, and what a form reset brings back. */
  defaultValue?: readonly Item[] | undefined
  /** Called when a row is added, removed, brought back or moved. */
  onValueChange?:
    | ((value: Item[], eventDetails: RepeaterRootChangeEventDetails<Item>) => void)
    | undefined
  /** Returns the item of a new row, with a key no other item has. */
  createItem?: (() => Item) | undefined
  /** Returns the key of an item, which must not change while its row is edited. */
  getItemKey?: ((item: Item) => RepeaterKey) | undefined
  /** Converts an item to the text its row is called. */
  itemToStringLabel?: ((item: Item, index: number) => string) | undefined
  /** What the names of the rows' fields start with. */
  name?: string | undefined
  /**
   * The number of rows below which none can be removed.
   * @default 0
   */
  min?: number | undefined
  /** The number of rows from which none can be added. */
  max?: number | undefined
  /**
   * The layout the keys and the drag follow.
   * @default 'vertical'
   */
  orientation?: RepeaterOrientation | undefined
  /** Whether a row may be moved to a place. */
  canMove?: RepeaterCanMove<Item> | undefined
  /**
   * What a pointer drag starts from: the Handle only, or anywhere on an Item but its controls.
   * @default 'handle'
   */
  dragActivator?: RepeaterDragActivator | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to add, remove and move rows.
   * @default false
   */
  readOnly?: boolean | undefined
  /** The texts of the names, the descriptions and the announcements. */
  labels?: Partial<RepeaterRootLabels> | undefined
  /** A ref to imperative actions: `add`, `remove`, `move` and `undo`. */
  actionsRef?: { current: RepeaterRootActions<Item> | null } | undefined
}

export interface RepeaterListState extends CoreRepeaterListState {}

export interface RepeaterListProps<Item = any> extends Omit<
  PartProps<RepeaterListState>,
  'children'
> {
  /** Rendered for each row: `{#snippet children(item, row)}`. */
  children?: Snippet<[item: Item, row: RepeaterRow<Item>]> | undefined
}

export interface RepeaterItemState extends CoreRepeaterItemState {}

export interface RepeaterItemProps extends PartProps<RepeaterItemState> {
  /** The item this row is for. */
  value: any
}

export interface RepeaterAddState extends CoreRepeaterButtonState {}
export interface RepeaterUndoState extends CoreRepeaterButtonState {}
export interface RepeaterRemoveState extends CoreRepeaterButtonState {}
export interface RepeaterHandleState extends CoreRepeaterHandleState {}
export interface RepeaterMoveButtonState extends CoreRepeaterMoveButtonState {}

interface ButtonProps {
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface RepeaterAddProps extends PartProps<RepeaterAddState>, ButtonProps {}

export interface RepeaterUndoProps extends PartProps<RepeaterUndoState>, ButtonProps {}

export interface RepeaterRemoveProps extends PartProps<RepeaterRemoveState>, ButtonProps {
  /**
   * Whether the row cannot be removed.
   * @default false
   */
  disabled?: boolean | undefined
}

export interface RepeaterHandleProps extends PartProps<RepeaterHandleState>, ButtonProps {
  /**
   * Whether the Handle stays focusable while it cannot move its row.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export interface RepeaterMoveButtonProps extends PartProps<RepeaterMoveButtonState>, ButtonProps {
  /** Where the button moves its row. */
  to: RepeaterMoveTarget
  /**
   * Whether the button stays focusable while its move does not apply.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}
