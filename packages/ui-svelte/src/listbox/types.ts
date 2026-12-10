import type { ChangeEventDetails, FieldRootState } from '@hamur/ui-core'
import type { ListboxHighlightDetails } from '@hamur/ui-dom'
import type { PartProps } from '../internals/primitive.svelte'
import type {
  ListboxSeparatorProps,
  ListboxSeparatorState,
} from '../internals/ListboxSeparator.svelte'

export type ListboxChangeEventReason = 'pointer' | 'keyboard'
export type ListboxChangeEventDetails = ChangeEventDetails<ListboxChangeEventReason>

export interface ListboxRootState extends FieldRootState {
  /** Whether the user should be unable to change the selection. */
  readOnly: boolean
  /** Whether the user must choose a value before submitting a form. */
  required: boolean
  /** Whether multiple items can be selected. */
  multiple: boolean
  /** Whether the listbox has no items. */
  empty: boolean
  /** The orientation of the listbox. */
  orientation: 'horizontal' | 'vertical'
}

export interface ListboxRootProps<Value = any> extends PartProps<ListboxRootState> {
  /** The value of the listbox. Controlled: pair with `onValueChange`. An array when `multiple`. */
  value?: Value | readonly Value[] | null | undefined
  /** The uncontrolled value of the listbox when it is initially rendered. */
  defaultValue?: Value | readonly Value[] | null | undefined
  /** Called when the value changes. Call `details.cancel()` to keep the old value. */
  onValueChange?: ((value: any, details: ListboxChangeEventDetails) => void) | undefined
  /**
   * Whether multiple items can be selected.
   * @default false
   */
  multiple?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the last selected item of a `multiple` listbox cannot be deselected, so the listbox
   * is never empty once an item is selected. Select All then does not clear the selection either.
   * Only has an effect with `multiple`: a single listbox never deselects on a repeated press, like
   * a native `<select>`.
   * @default false
   */
  disallowEmptySelection?: boolean | undefined
  /**
   * The value of the highlighted item (the one that holds focus). When it changes while focus is
   * inside the listbox, focus moves to that item. It never moves focus into the listbox.
   */
  highlightedValue?: Value | null | undefined
  /** Called with the value of the highlighted item, `null` when focus leaves the listbox. */
  onHighlightChange?: ((value: any) => void) | undefined
  /**
   * Whether the user should be unable to change the selection.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /** Identifies the form that owns the hidden input. */
  form?: string | undefined
  /**
   * The orientation of the listbox. Arrow keys follow it.
   * @default 'vertical'
   */
  orientation?: 'horizontal' | 'vertical' | undefined
  /**
   * Whether to loop keyboard focus back to the first item at the end of the list.
   * @default true
   */
  loopFocus?: boolean | undefined
  /** Custom comparison of an item value with the value. Defaults to `Object.is`. */
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined
  /** Converts an object item value to a string for form submission. */
  itemToStringValue?: ((itemValue: Value) => string) | undefined
  /**
   * Every item of the list, mounted or not. Read when `virtualized`: Home, End, Page Up, Page
   * Down, `loopFocus`, typeahead, Shift ranges and Select All then work on `items` by index.
   */
  items?: readonly Value[] | undefined
  /**
   * Whether the items are rendered by an external virtualizer, so only some of `items` are
   * mounted. Needs `items`. Give each `ListboxItem` its `index`.
   * @default false
   */
  virtualized?: boolean | undefined
  /** Converts an object item to the text typeahead matches. Only used with `virtualized`. */
  itemToStringLabel?: ((itemValue: Value) => string) | undefined
  /** Whether an item that is not mounted is disabled. Only used with `virtualized`. */
  isItemDisabled?: ((itemValue: Value) => boolean) | undefined
  /**
   * Virtualized only: called when keyboard navigation is about to move focus to the item at
   * `details.index`, which may not be mounted. Scroll it into view; focus moves to it as soon as
   * its `ListboxItem` mounts. Works like `onItemHighlighted` of Combobox.
   */
  onItemHighlighted?: ((itemValue: any, details: ListboxHighlightDetails) => void) | undefined
  /** A ref to access the hidden input element. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
  id?: string | undefined
}

export interface ListboxItemState {
  /** Whether the item should ignore user interaction. */
  disabled: boolean
  /** Whether the item is selected. */
  selected: boolean
  /** Whether the item is highlighted (it holds focus). */
  highlighted: boolean
}

export interface ListboxItemProps extends PartProps<ListboxItemState> {
  /** A unique value that identifies this item. Compared with the listbox value. */
  value?: any
  /** Overrides the text that typeahead matches. By default the item's text content. */
  label?: string | undefined
  /**
   * The zero-based position of the item in the full list. Set it when only some items are
   * rendered (a virtualized list): it becomes `aria-posinset` and tells the listbox which item
   * this is. Without it a virtualized list finds the position by value in `items`.
   */
  index?: number | undefined
  /** The size of the full list, for `aria-setsize`. A virtualized list takes it from `items`. */
  count?: number | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  id?: string | undefined
}

export interface ListboxItemIndicatorState {
  selected: boolean
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface ListboxItemIndicatorProps extends PartProps<ListboxItemIndicatorState> {
  /** Whether to keep the HTML element in the DOM when the item is not selected. */
  keepMounted?: boolean | undefined
}

export interface ListboxItemTextProps extends PartProps<Record<string, never>> {}

export interface ListboxEmptyProps extends PartProps<Record<string, never>> {}

export interface ListboxGroupProps extends PartProps<Record<string, never>> {}

export interface ListboxGroupLabelProps extends PartProps<Record<string, never>> {
  id?: string | undefined
}

export type { ListboxSeparatorProps, ListboxSeparatorState }
