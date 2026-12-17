import type { Snippet } from 'svelte'
import type {
  ActionDetails,
  ChangeEventDetails,
  SortableListCanMoveDetails,
  SortableListChangeEventReason,
  SortableListDragActivator,
  SortableListHandleState as CoreSortableListHandleState,
  SortableListItemState as CoreSortableListItemState,
  SortableListLabels,
  SortableListListState as CoreSortableListListState,
  SortableListMoveButtonState as CoreSortableListMoveButtonState,
  SortableListMoveTarget,
  SortableListOrientation,
  SortableListRootState as CoreSortableListRootState,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export interface SortableListRootState extends CoreSortableListRootState {}

export interface SortableListRootActions<Item = any> {
  /**
   * Commits a move as a MoveButton would. Returns `false` when it does not apply or the change
   * was canceled.
   */
  move(item: Item, to: number): boolean
  /** Cancels a grab or a drag. */
  cancel(): void
}

export type SortableListRootLabels = SortableListLabels
export type SortableListRootChangeEventReason = SortableListChangeEventReason

export interface SortableListRootChangeEventCustomProperties<Item = any> {
  /** The moved item. */
  item: Item
  /** Its index in the old value. */
  from: number
  /** Its index in the new value. */
  to: number
}

export type SortableListRootChangeEventDetails<Item = any> =
  ChangeEventDetails<SortableListRootChangeEventReason> &
    SortableListRootChangeEventCustomProperties<Item>

export interface SortableListRootProps<Item = any> extends PartProps<SortableListRootState> {
  /** Every item, in order. Use when controlled. */
  value?: readonly Item[] | undefined
  /**
   * Every item, in order, when the component is initially rendered, and what a form reset
   * brings back. Use when uncontrolled.
   */
  defaultValue?: readonly Item[] | undefined
  /** Called once per committed move. */
  onValueChange?:
    | ((value: Item[], eventDetails: SortableListRootChangeEventDetails<Item>) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the list shows the new order and has `data-pending`;
   * when it rejects, the list shows the last confirmed order again, once the drag in progress, if
   * any, has ended.
   */
  valueChangeAction?:
    | ((value: Item[], details: ActionDetails<SortableListRootChangeEventDetails<Item>>) => unknown)
    | undefined
  /** Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`. */
  onActionError?:
    | ((error: unknown, details: SortableListRootChangeEventDetails<Item>) => void)
    | undefined
  /** Custom comparison logic used to tell two items apart. Defaults to `Object.is`. */
  isItemEqualToValue?: ((item: Item, other: Item) => boolean) | undefined
  /** Converts an item to the text its Handle and MoveButtons are named and announced with. */
  itemToStringLabel?: ((item: Item) => string) | undefined
  /** Converts an item to the string submitted with a form. */
  itemToStringValue?: ((item: Item) => string) | undefined
  /**
   * Whether an item may be moved to a place. A refused place is never a target: keys and
   * MoveButtons pass over it, and a drag keeps the last allowed place.
   */
  canMove?: ((details: SortableListCanMoveDetails<Item>) => boolean) | undefined
  /**
   * The layout the keys and the drag follow: a column, a row, or a wrapping grid.
   * @default 'vertical'
   */
  orientation?: SortableListOrientation | undefined
  /**
   * What a pointer drag starts from: the Handle only, or anywhere on an Item but its controls.
   * @default 'handle'
   */
  dragActivator?: SortableListDragActivator | undefined
  /**
   * How long, in milliseconds, a touch on an Item's body is held before it drags.
   * @default 250
   */
  longPressDelay?: number | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to move items. The hidden inputs still submit.
   * @default false
   */
  readOnly?: boolean | undefined
  /** Identifies the field when a form is submitted: one entry per item, in order. */
  name?: string | undefined
  /** Identifies the form that owns the hidden inputs. */
  form?: string | undefined
  /**
   * The texts of the names, the instructions and the announcements. `{name}`, `{position}` and
   * `{count}` are filled in; an empty string turns a text off.
   */
  labels?: Partial<SortableListRootLabels> | undefined
  /** A ref to imperative actions. */
  actionsRef?: { current: SortableListRootActions<Item> | null } | undefined
  id?: string | undefined
}

export interface SortableListListState extends CoreSortableListListState {}

export interface SortableListListProps<Item = any> extends Omit<
  PartProps<SortableListListState>,
  'children'
> {
  /**
   * Rendered for each item of the value, in order: `{#snippet children(item, index)}`.
   */
  children?: Snippet<[item: Item, index: number]> | undefined
}

export interface SortableListItemState extends CoreSortableListItemState {}

export interface SortableListItemProps extends PartProps<SortableListItemState> {
  /** The item this entry shows: an entry of the Root's value. */
  value: any
  /**
   * Whether the item cannot be moved.
   * @default false
   */
  disabled?: boolean | undefined
}

export interface SortableListHandleState extends CoreSortableListHandleState {}

export interface SortableListHandleProps extends PartProps<SortableListHandleState> {
  /**
   * Whether the Handle stays focusable while it cannot move its Item.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface SortableListMoveButtonState extends CoreSortableListMoveButtonState {}

export interface SortableListMoveButtonProps extends PartProps<SortableListMoveButtonState> {
  /** Where the button moves its Item: one place back or forward, or to the start or the end. */
  to: SortableListMoveTarget
  /**
   * Whether the button stays focusable while its move does not apply.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}
