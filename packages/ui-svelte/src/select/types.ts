import type { Snippet } from 'svelte'
import type { ActionDetails, FieldRootState } from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'
import type { AnchorPositioningProps } from '../internals/positionerProps'
import type {
  ListboxSeparatorProps as SelectSeparatorProps,
  ListboxSeparatorState as SelectSeparatorState,
} from '../internals/ListboxSeparator.svelte'

export interface SelectChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export interface SelectOpenChangeEventDetails extends SelectChangeEventDetails {
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose(): void
}

export interface SelectRootActions {
  unmount: () => void
  close: () => void
}

export interface SelectRootProps<Value = any> {
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /** Identifies the form that owns the hidden input. */
  form?: string | undefined
  /** Provides a hint to the browser for autofill. */
  autoComplete?: string | undefined
  /** The id of the Select. */
  id?: string | undefined
  required?: boolean | undefined
  readOnly?: boolean | undefined
  disabled?: boolean | undefined
  multiple?: boolean | undefined
  highlightItemOnHover?: boolean | undefined
  defaultOpen?: boolean | undefined
  /** Whether the popup is open. Controlled: pair with `onOpenChange`. */
  open?: boolean | undefined
  onOpenChange?: ((open: boolean, details: SelectOpenChangeEventDetails) => void) | undefined
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  modal?: boolean | undefined
  /** Receives `{ unmount, close }` to control the select imperatively. */
  actionsRef?: { current: SelectRootActions | null } | undefined
  /** A ref to access the hidden input element. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
  /** Data structure of the items rendered in the popup. */
  items?: any
  /**
   * Whether the item at `index` is disabled, for items that are not mounted (a virtualized list).
   * Keyboard navigation and typeahead check it before the mounted item's own `disabled`.
   */
  isItemDisabled?: ((itemValue: Value, index: number) => boolean) | undefined
  itemToStringLabel?: ((itemValue: Value) => string) | undefined
  itemToStringValue?: ((itemValue: Value) => string) | undefined
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined
  defaultValue?: any
  /** The selected value. Controlled: pair with `onValueChange`. */
  value?: any
  onValueChange?: ((value: any, details: SelectChangeEventDetails) => void) | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the select shows the new value and its parts have
   * `data-pending`; when it rejects, the select shows the last confirmed value again.
   */
  valueChangeAction?:
    | ((value: any, details: ActionDetails<SelectChangeEventDetails>) => unknown)
    | undefined
  /** Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`. */
  onActionError?: ((error: unknown, details: SelectChangeEventDetails) => void) | undefined
  children?: Snippet<[{ payload: unknown }]> | undefined
}

export interface SelectLabelProps extends PartProps<FieldRootState> {}

export interface SelectTriggerState extends FieldRootState {
  open: boolean
  disabled: boolean
  value: any
  readOnly: boolean
  popupSide: string | null
  placeholder: boolean
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface SelectTriggerProps extends PartProps<SelectTriggerState> {
  id?: string | undefined
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
}

export interface SelectValueState {
  /** The value of the currently selected item. */
  value: any
  /** Whether the placeholder is being displayed. */
  placeholder: boolean
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface SelectValueProps extends Omit<
  PartProps<SelectValueState>,
  'children' | 'placeholder'
> {
  /**
   * Formats the selected value: a snippet that receives the value,
   * `{#snippet children(value)}`. A snippet without a parameter replaces the label.
   */
  children?: Snippet<[value: any]> | undefined
  /**
   * The placeholder to display when no value is selected: text or a snippet. This is
   * overridden by `children` if specified, or by a null item's label in `items`.
   */
  placeholder?: string | Snippet | undefined
}

export interface SelectIconState {
  open: boolean
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface SelectIconProps extends PartProps<SelectIconState> {}

export interface SelectPortalProps extends PartProps<Record<string, never>> {
  /** The element to portal into. Defaults to `document.body`. */
  container?: any
}

export interface SelectBackdropState {
  open: boolean
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface SelectBackdropProps extends PartProps<SelectBackdropState> {}

export interface SelectPositionerState {
  open: boolean
  side: string
  align: string
  anchorHidden: boolean
}

export interface SelectPositionerProps
  extends PartProps<SelectPositionerState>, AnchorPositioningProps {
  /**
   * Whether the positioner overlaps the trigger so the selected item's text is aligned with the
   * trigger's value text. This only applies to mouse input and is automatically disabled if
   * there is not enough space.
   */
  alignItemWithTrigger?: boolean | undefined
}

export interface SelectPopupState {
  open: boolean
  transitionStatus: 'starting' | 'ending' | undefined
  side: string
  align: string
}

export interface SelectPopupProps extends PartProps<SelectPopupState> {
  /** The element to focus when the select closes. */
  finalFocus?: any
}

export interface SelectListProps extends PartProps<Record<string, never>> {}

export interface SelectItemState {
  disabled: boolean
  selected: boolean
  highlighted: boolean
}

export interface SelectItemProps extends PartProps<SelectItemState> {
  /** A unique value that identifies this select item. */
  value?: any
  /** The text used for typeahead and autofill matching. Defaults to the text content. */
  label?: string | undefined
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
}

export interface SelectItemIndicatorState {
  selected: boolean
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface SelectItemIndicatorProps extends PartProps<SelectItemIndicatorState> {
  /** Whether to keep the HTML element in the DOM when the item is not selected. */
  keepMounted?: boolean | undefined
}

export interface SelectItemTextProps extends PartProps<Record<string, never>> {}

export interface SelectArrowState {
  open: boolean
  side: string
  align: string
  uncentered: boolean
}

export interface SelectArrowProps extends PartProps<SelectArrowState> {}

export interface SelectScrollArrowState {
  direction: 'up' | 'down'
  visible: boolean
  side: string
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface SelectScrollArrowProps extends PartProps<SelectScrollArrowState> {
  /** Whether to keep the HTML element in the DOM while the arrow is hidden. */
  keepMounted?: boolean | undefined
}

export type SelectScrollUpArrowProps = SelectScrollArrowProps
export type SelectScrollDownArrowProps = SelectScrollArrowProps

export interface SelectGroupProps extends PartProps<Record<string, never>> {}

export interface SelectGroupLabelProps extends PartProps<Record<string, never>> {
  id?: string | undefined
}

export type { SelectSeparatorProps, SelectSeparatorState }
