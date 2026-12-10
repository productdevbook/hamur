import type { Snippet } from 'svelte'
import type { ActionDetails, FieldRootState } from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'
import type { AnchorPositioningProps } from '../internals/positionerProps'
import type {
  ListboxSeparatorProps as ComboboxSeparatorProps,
  ListboxSeparatorState as ComboboxSeparatorState,
} from '../internals/ListboxSeparator.svelte'

export interface ComboboxChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
  [key: string]: any
}

export interface ComboboxOpenChangeEventDetails extends ComboboxChangeEventDetails {
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose(): void
}

export interface ComboboxHighlightEventDetails {
  reason: string
  event: Event | undefined
  index: number
}

export interface ComboboxRootActions {
  unmount: () => void
  close: () => void
}

export interface ComboboxRootProps<Value = any> {
  id?: string | undefined
  /** Whether multiple items can be selected. */
  multiple?: boolean | undefined
  /** The selected value of the combobox. Controlled: pair with `onValueChange`. */
  value?: any
  /** The uncontrolled value of the combobox when it's initially rendered. */
  defaultValue?: any
  onValueChange?: ((value: any, details: ComboboxChangeEventDetails) => void) | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the combobox shows the new value and its parts have
   * `data-pending`; when it rejects, the combobox shows the last confirmed value again.
   */
  valueChangeAction?:
    | ((value: any, details: ActionDetails<ComboboxChangeEventDetails>) => unknown)
    | undefined
  /** Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`. */
  onActionError?: ((error: unknown, details: ComboboxChangeEventDetails) => void) | undefined
  defaultInputValue?: string | number | undefined
  inputValue?: string | number | undefined
  onInputValueChange?: ((value: string, details: ComboboxChangeEventDetails) => void) | undefined
  open?: boolean | undefined
  defaultOpen?: boolean | undefined
  onOpenChange?: ((open: boolean, details: ComboboxOpenChangeEventDetails) => void) | undefined
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  onItemHighlighted?:
    | ((value: Value | undefined, details: ComboboxHighlightEventDetails) => void)
    | undefined
  name?: string | undefined
  form?: string | undefined
  disabled?: boolean | undefined
  readOnly?: boolean | undefined
  required?: boolean | undefined
  /** A ref to access the hidden input element. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
  grid?: boolean | undefined
  items?: any
  filteredItems?: any
  filter?: any
  openOnInputClick?: boolean | undefined
  autoHighlight?: boolean | 'always' | undefined
  highlightItemOnHover?: boolean | undefined
  loopFocus?: boolean | undefined
  itemToStringLabel?: ((item: Value) => string) | undefined
  itemToStringValue?: ((item: Value) => string) | undefined
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined
  virtualized?: boolean | undefined
  /**
   * Whether the item at `index` is disabled, for items that are not mounted (a virtualized list).
   * Keyboard navigation checks it before the mounted item's own `disabled`.
   */
  isItemDisabled?: ((itemValue: Value, index: number) => boolean) | undefined
  inline?: boolean | undefined
  modal?: boolean | undefined
  limit?: number | undefined
  /** Provides a hint to the browser for autofill. */
  autoComplete?: string | undefined
  locale?: Intl.LocalesArgument | undefined
  /** Receives `{ unmount, close }` to control the combobox imperatively. */
  actionsRef?: { current: ComboboxRootActions | null } | undefined
  children?: Snippet<[{ payload: unknown }]> | undefined
}

export interface ComboboxLabelProps extends PartProps<FieldRootState> {}

export interface ComboboxValueProps {
  /**
   * Formats the selected value: a snippet that receives the value,
   * `{#snippet children(value)}`.
   */
  children?: Snippet<[value: any]> | undefined
  /**
   * The placeholder to display when no value is selected: text or a snippet. This is
   * overridden by `children` if specified, or by a null item's label in `items`.
   */
  placeholder?: string | Snippet | undefined
}

export interface ComboboxInputState extends FieldRootState {
  open: boolean
  disabled: boolean
  readOnly: boolean
  popupSide: string | null
  listEmpty: boolean
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface ComboboxInputProps extends PartProps<ComboboxInputState> {
  ref?: HTMLInputElement | null | undefined
  id?: string | undefined
  disabled?: boolean | undefined
}

export interface ComboboxInputGroupState extends FieldRootState {
  open: boolean
  disabled: boolean
  readOnly: boolean
  popupSide: string | null
  listEmpty: boolean
  placeholder: boolean
}

export interface ComboboxInputGroupProps extends PartProps<ComboboxInputGroupState> {}

export interface ComboboxTriggerState extends FieldRootState {
  open: boolean
  disabled: boolean
  readOnly: boolean
  popupSide: string | null
  listEmpty: boolean
  placeholder: boolean
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface ComboboxTriggerProps extends PartProps<ComboboxTriggerState> {
  id?: string | undefined
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
}

export interface ComboboxListState {
  empty: boolean
}

export interface ComboboxListProps extends PartProps<ComboboxListState> {}

export interface ComboboxStatusProps extends PartProps<Record<string, never>> {}

export interface ComboboxPortalProps extends PartProps<Record<string, never>> {
  /** Whether to keep the portal mounted in the DOM while the popup is hidden. */
  keepMounted?: boolean | undefined
  /** The element to portal into. Defaults to `document.body`. */
  container?: any
}

export interface ComboboxBackdropState {
  open: boolean
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface ComboboxBackdropProps extends PartProps<ComboboxBackdropState> {}

export interface ComboboxPositionerState {
  open: boolean
  side: string
  align: string
  anchorHidden: boolean
  empty: boolean
}

export interface ComboboxPositionerProps
  extends PartProps<ComboboxPositionerState>, AnchorPositioningProps {}

export interface ComboboxPopupState {
  open: boolean
  side: string
  align: string
  anchorHidden: boolean
  transitionStatus: 'starting' | 'ending' | undefined
  empty: boolean
}

export interface ComboboxPopupProps extends PartProps<ComboboxPopupState> {
  /** The element to focus when the popup opens. */
  initialFocus?: any
  /** The element to focus when the popup closes. */
  finalFocus?: any
}

export interface ComboboxArrowState {
  open: boolean
  side: string
  align: string
  uncentered: boolean
}

export interface ComboboxArrowProps extends PartProps<ComboboxArrowState> {}

export interface ComboboxIconProps extends PartProps<Record<string, never>> {}

export interface ComboboxGroupProps extends PartProps<Record<string, never>> {
  /** The items in this group, which a `Combobox.Collection` inside it renders. */
  items?: readonly any[] | undefined
}

export interface ComboboxGroupLabelProps extends PartProps<Record<string, never>> {
  id?: string | undefined
}

export interface ComboboxItemState {
  disabled: boolean
  selected: boolean
  highlighted: boolean
}

export interface ComboboxItemProps extends PartProps<ComboboxItemState> {
  /** A unique value that identifies this item. */
  value?: any
  /** The index of the item in the list. Improves performance when specified. */
  index?: number | undefined
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
}

export interface ComboboxItemIndicatorState {
  selected: boolean
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface ComboboxItemIndicatorProps extends PartProps<ComboboxItemIndicatorState> {
  /** Whether to keep the HTML element in the DOM when the item is not selected. */
  keepMounted?: boolean | undefined
}

export interface ComboboxChipsProps extends PartProps<Record<string, never>> {}

export interface ComboboxChipState {
  disabled: boolean
}

export interface ComboboxChipProps extends PartProps<ComboboxChipState> {}

export interface ComboboxChipRemoveState {
  disabled: boolean
}

export interface ComboboxChipRemoveProps extends PartProps<ComboboxChipRemoveState> {
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
}

export interface ComboboxRowProps extends PartProps<Record<string, never>> {}

export interface ComboboxCollectionProps {
  /** Renders each filtered item: `{#snippet children(item, index)}`. */
  children?: Snippet<[item: any, index: number]> | undefined
}

export interface ComboboxEmptyProps extends PartProps<Record<string, never>> {}

export interface ComboboxClearState {
  disabled: boolean
  visible: boolean
  open: boolean
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface ComboboxClearProps extends PartProps<ComboboxClearState> {
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  /** Whether the component should remain mounted in the DOM when not visible. */
  keepMounted?: boolean | undefined
}

export type { ComboboxSeparatorProps, ComboboxSeparatorState }
