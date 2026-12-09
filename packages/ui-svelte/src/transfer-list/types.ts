import type { Snippet } from 'svelte'
import type {
  ChangeEventDetails,
  FieldRootState,
  TransferListActionName,
  TransferListChangeEventReason,
  TransferListDropPosition,
  TransferListLabels,
  TransferListSide,
  TransferListSideState,
} from '@hamur/ui-core'
import type { ListboxHighlightDetails, TransferListQueryChangeReason } from '@hamur/ui-dom'
import type { TransitionStatus } from '../internals/internals.svelte'
import type { ClassValue } from 'svelte/elements'
import type { PartProps } from '../internals/primitive.svelte'
import type { InputProps, InputState } from '../input'
import type { ListboxChangeEventDetails, ListboxItemState, ListboxRootState } from '../listbox'

export interface TransferListRootState extends FieldRootState {
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the user should be unable to move items. */
  readOnly: boolean
  /** Whether the user must choose at least one item before submitting a form. */
  required: boolean
  /** Whether items of this transfer list are being dragged. */
  dragging: boolean
}

export interface TransferListRootActions {
  /**
   * Does what an Action with this `action` does on press, on the current selection. Returns
   * `false` when the action does not apply or the change was canceled.
   */
  move(action: TransferListActionName): boolean
}

export type TransferListRootLabels = TransferListLabels
export type TransferListRootChangeEventReason = TransferListChangeEventReason

export interface TransferListRootChangeEventCustomProperties {
  /** The action that moved the items. */
  action: TransferListActionName
  /** The moved items, in order. */
  items: unknown[]
  /** The side the items left. */
  from: TransferListSide
  /** The side the items arrived on; `target` for both on a reorder. */
  to: TransferListSide
}

export type TransferListRootChangeEventDetails =
  ChangeEventDetails<TransferListRootChangeEventReason> &
    TransferListRootChangeEventCustomProperties

export interface TransferListRootProps<Item = any> extends PartProps<TransferListRootState> {
  /**
   * Every item of the transfer list, on either side. The available List shows the items that
   * are not in the value, in this order.
   */
  items: readonly Item[]
  /** The chosen items, in their order. Use when controlled. */
  value?: readonly Item[] | undefined
  /**
   * The chosen items when the component is initially rendered, and what a form reset brings
   * back. Use when uncontrolled.
   */
  defaultValue?: readonly Item[] | undefined
  /** Called when items are moved or the chosen items are reordered. */
  onValueChange?:
    | ((value: Item[], eventDetails: TransferListRootChangeEventDetails) => void)
    | undefined
  /** Converts an item to the text it is announced, filtered and matched by typeahead with. */
  itemToStringLabel?: ((item: Item) => string) | undefined
  /** Converts an item to the string submitted with a form. */
  itemToStringValue?: ((item: Item) => string) | undefined
  /** Custom comparison of an item with a value entry. Defaults to `Object.is`. */
  isItemEqualToValue?: ((item: Item, value: Item) => boolean) | undefined
  /** Whether an item is disabled: it cannot be selected, moved or dragged. */
  isItemDisabled?: ((item: Item) => boolean) | undefined
  /**
   * Whether an item matches a Filter's query. By default, a locale-aware "contains" match of
   * `itemToStringLabel`.
   */
  filter?: ((item: Item, query: string) => boolean) | undefined
  /**
   * Whether the chosen items can be reordered: the `moveUp` and `moveDown` Actions, Alt+Up and
   * Alt+Down in the chosen List, and drops between chosen items.
   * @default false
   */
  reorderable?: boolean | undefined
  /**
   * Whether items can be dragged between the two Lists, and within the chosen List when
   * `reorderable`.
   * @default false
   */
  allowDrag?: boolean | undefined
  /**
   * Whether a double click on an item moves it to the other List.
   * @default true
   */
  moveOnDoubleClick?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to select or move items. Focus, navigation and the
   * Filters still work.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose at least one item before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /** Identifies the field when a form is submitted: one entry per chosen item, in order. */
  name?: string | undefined
  /** Identifies the form that owns the hidden inputs. */
  form?: string | undefined
  /** A ref to access the hidden input that carries `required`. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
  /**
   * The texts of the announcements and of the Actions' default names. `{list}` is the
   * destination List's Label text.
   */
  labels?: Partial<TransferListRootLabels> | undefined
  /** A ref to imperative actions. */
  actionsRef?: { current: TransferListRootActions | null } | undefined
  id?: string | undefined
}

interface TransferListListExtraState {
  side: TransferListSide
  empty: boolean
  filtered: boolean
  dropTarget: boolean
}

export interface TransferListSourceState extends TransferListSideState {}

export interface TransferListSourceProps extends PartProps<TransferListSourceState> {}

export interface TransferListTargetState extends TransferListSideState {}

export interface TransferListTargetProps extends PartProps<TransferListTargetState> {}

export interface TransferListLabelState extends TransferListSideState {}

export interface TransferListLabelProps extends PartProps<TransferListLabelState> {
  id?: string | undefined
}

export interface TransferListEmptyState extends TransferListSideState {}

export interface TransferListEmptyProps extends PartProps<TransferListEmptyState> {}

export interface TransferListItemTextState {}

export interface TransferListItemTextProps extends PartProps<TransferListItemTextState> {}

export interface TransferListListState extends ListboxRootState, TransferListListExtraState {}

export type TransferListListChangeEventDetails = ListboxChangeEventDetails

export interface TransferListListProps<Item = any> extends Omit<
  PartProps<TransferListListState>,
  'children'
> {
  render?: PartProps<TransferListListState>['render']
  ref?: HTMLElement | null
  /** The selected items of this List. Use when controlled. */
  selection?: readonly Item[] | undefined
  /**
   * The selected items when the component is initially rendered, and what a form reset brings
   * back. Use when uncontrolled.
   */
  defaultSelection?: readonly Item[] | undefined
  /** Called when the selection of this List changes. */
  onSelectionChange?:
    | ((selection: Item[], eventDetails: TransferListListChangeEventDetails) => void)
    | undefined
  /**
   * The orientation of the List. Arrow keys follow it.
   * @default 'vertical'
   */
  orientation?: 'vertical' | 'horizontal' | undefined
  /**
   * Whether to loop keyboard focus back to the first item when the end of the List is reached
   * while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * Whether the items are rendered by an external virtualizer, so only some of the side's items
   * are mounted. Give each `TransferList.Item` its `index`.
   * @default false
   */
  virtualized?: boolean | undefined
  /** The value of the highlighted item (the one that holds focus). */
  highlightedValue?: Item | null | undefined
  /** Called when the highlighted item changes. `null` when focus leaves the List. */
  onHighlightChange?: ((item: Item | null) => void) | undefined
  /**
   * Virtualized only: called when keyboard navigation is about to move focus to the item at
   * `details.index`, which may not be mounted. Scroll it into view.
   */
  onItemHighlighted?: ((item: Item, details: ListboxHighlightDetails) => void) | undefined
  /**
   * Rendered for each item of the side that the Filter keeps, in order:
   * `{#snippet children(item, index)}`.
   */
  children?: Snippet<[item: Item, index: number]> | undefined
}

interface TransferListItemExtraState {
  side: TransferListSide
  dragging: boolean
  dropTarget: TransferListDropPosition | null
}

export interface TransferListItemState extends ListboxItemState, TransferListItemExtraState {}

export interface TransferListItemProps extends PartProps<TransferListItemState> {
  /** The item this option shows: an entry of the Root's `items` (or of its value). */
  value: any
  /**
   * The zero-based position of the item among the List's shown items. Set it in a virtualized
   * List.
   */
  index?: number | undefined
}

interface TransferListFilterExtraState {
  side: TransferListSide
  filtered: boolean
}

export interface TransferListFilterState extends InputState, TransferListFilterExtraState {}

export type TransferListFilterChangeEventReason = TransferListQueryChangeReason
export type TransferListFilterChangeEventDetails =
  ChangeEventDetails<TransferListFilterChangeEventReason>

export interface TransferListFilterProps extends Omit<
  InputProps,
  'value' | 'defaultValue' | 'onValueChange' | 'name' | 'class' | 'style' | 'render'
> {
  /** The query. Use when controlled. */
  value?: string | undefined
  /**
   * The query when the component is initially rendered, and what a form reset brings back.
   * Use when uncontrolled.
   */
  defaultValue?: string | undefined
  /** Called when the query changes. */
  onValueChange?:
    | ((query: string, eventDetails: TransferListFilterChangeEventDetails) => void)
    | undefined
  class?: ClassValue | ((state: TransferListFilterState) => ClassValue)
  style?:
    | string
    | Record<string, unknown>
    | ((state: TransferListFilterState) => string | Record<string, unknown>)
  render?: PartProps<TransferListFilterState>['render']
  ref?: HTMLInputElement | null
}

export interface TransferListActionState {
  /** The action the button performs. */
  action: TransferListActionName
  /** Whether the action does not apply now. */
  disabled: boolean
}

export interface TransferListActionProps extends PartProps<TransferListActionState> {
  /** What the button does. */
  action: TransferListActionName
  /**
   * Whether the button stays focusable while its action does not apply.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface TransferListItemIndicatorState {
  /** Whether the item is selected. */
  selected: boolean
  /** The transition status of the component. */
  transitionStatus: TransitionStatus
}

export interface TransferListItemIndicatorProps extends PartProps<TransferListItemIndicatorState> {
  /**
   * Whether to keep the HTML element in the DOM when the item is not selected.
   * @default false
   */
  keepMounted?: boolean | undefined
}
