import type { Snippet } from 'svelte'
import type { ChangeEventDetails, WheelPickerChangeReason } from '@hamur/ui-core'
import type { WheelPickerActions } from '@hamur/ui-dom/wheel-picker'
import type { PartProps } from '../internals/primitive.svelte'

export type WheelPickerRootActions = WheelPickerActions

export interface WheelPickerRootState {
  /** Whether the wheel picker is disabled. */
  disabled: boolean
  /** Whether the wheel picker is read-only. */
  readOnly: boolean
  /** Whether a column is scrolling. */
  scrolling: boolean
}

export interface WheelPickerRootProps extends PartProps<WheelPickerRootState> {
  /**
   * Whether every column should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the value of any column.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * A ref to imperative actions: `settle()` ends the scroll of every moving column and selects
   * the item at its centre at once.
   */
  actionsRef?: { current: WheelPickerRootActions | null } | undefined
}

export interface WheelPickerColumnLabelState {}
export interface WheelPickerColumnLabelProps extends PartProps<WheelPickerColumnLabelState> {}

export interface WheelPickerIndicatorState {}
export interface WheelPickerIndicatorProps extends PartProps<WheelPickerIndicatorState> {}

export interface WheelPickerColumnState {
  /** Whether the column is disabled. */
  disabled: boolean
  /** Whether the column is read-only. */
  readOnly: boolean
  /** Whether the column is scrolling. */
  scrolling: boolean
  /** Whether the column is dragged with the mouse. */
  dragging: boolean
}

export type WheelPickerColumnChangeEventReason = WheelPickerChangeReason

export type WheelPickerColumnChangeEventDetails = ChangeEventDetails<WheelPickerChangeReason>

export interface WheelPickerColumnProps<Value = any> extends Omit<
  PartProps<WheelPickerColumnState>,
  'children'
> {
  /**
   * The items of the column, in order: strings, numbers or objects, each one once. When they
   * change and no longer hold the value, the item at the same position is selected, else the last.
   */
  items: readonly Value[]
  /** Renders the option of an item: a `<WheelPicker.Item value={item}>`. */
  children: Snippet<[item: Value]>
  /** The item at the centre of the column. Can be bound. */
  value?: Value | undefined
  /**
   * The item at the centre when the column is initially rendered. The first item that is not
   * disabled by default.
   */
  defaultValue?: Value | undefined
  /** Event handler called when another item is selected. */
  onValueChange?:
    | ((value: Value, eventDetails: WheelPickerColumnChangeEventDetails) => void)
    | undefined
  /**
   * Whether the column should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the value. The column scrolls back to it.
   * @default false
   */
  readOnly?: boolean | undefined
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /** Identifies the form that owns the hidden input. */
  form?: string | undefined
  /** Whether an item cannot be selected. The column passes over it. */
  isItemDisabled?: ((item: Value) => boolean) | undefined
  /** Custom comparison logic used to determine if an item matches the current value. */
  isItemEqualToValue?: ((item: Value, value: Value) => boolean) | undefined
  /** When the items are objects, converts an item to the text that typing matches. */
  itemToStringLabel?: ((item: Value) => string) | undefined
  /** When the items are objects, converts an item to the string a form submits. */
  itemToStringValue?: ((item: Value) => string) | undefined
  /**
   * Whether to render an inline script that scrolls to the selected item before the page
   * hydrates, so server-rendered HTML shows it at once.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}

export interface WheelPickerItemState {
  /** Whether the item is selected. */
  selected: boolean
  /** Whether the item is disabled. */
  disabled: boolean
}

export interface WheelPickerItemProps extends PartProps<WheelPickerItemState> {
  /** The item this option stands for: one of the Column's `items`. */
  value: any
}
