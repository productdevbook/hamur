import type { ActionDetails, ChangeEventDetails } from '@hamur/ui-core'
import type { CheckboxActionState, CheckboxState, FieldRootState } from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'
import type { TransitionStatus } from '../internals/internals.svelte'

export type CheckboxRootState = FieldRootState & CheckboxState & CheckboxActionState

export type CheckboxRootChangeEventReason = 'none'
export type CheckboxRootChangeEventDetails = ChangeEventDetails<'none'>

export interface CheckboxIndicatorState extends CheckboxRootState {
  /** The transition status of the component. */
  transitionStatus: TransitionStatus
}

export interface CheckboxRootProps extends PartProps<CheckboxRootState> {
  /** The id of the input element. */
  id?: string | undefined
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /** Identifies the form that owns the hidden input. Useful when the checkbox is rendered outside the form. */
  form?: string | undefined
  /**
   * Whether the checkbox is currently ticked.
   * To render an uncontrolled checkbox, use the `defaultChecked` prop instead.
   */
  checked?: boolean | undefined
  /**
   * Whether the checkbox is initially ticked.
   * To render a controlled checkbox, use the `checked` prop instead.
   * @default false
   */
  defaultChecked?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /** Called when the checkbox is ticked or unticked. Call `details.cancel()` to keep the old state. */
  onCheckedChange?:
    | ((checked: boolean, details: CheckboxRootChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onCheckedChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the checkbox shows the new value and its parts have
   * `data-pending`; when it rejects, the checkbox shows the last confirmed value again.
   */
  checkedChangeAction?:
    | ((checked: boolean, details: ActionDetails<CheckboxRootChangeEventDetails>) => unknown)
    | undefined
  /** Called with the reason when `checkedChangeAction` fails. Without it, the error is reported with `reportError`. */
  onActionError?: ((error: unknown, details: CheckboxRootChangeEventDetails) => void) | undefined
  /**
   * Whether the user should be unable to tick or untick the checkbox.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must tick the checkbox before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the checkbox is in a mixed state: neither ticked, nor unticked.
   * @default false
   */
  indeterminate?: boolean | undefined
  /** A ref to access the hidden `<input>` element. Its `current` is set while the input is mounted. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
  /**
   * Whether the checkbox controls a group of child checkboxes.
   * Must be used in a Checkbox Group.
   * @default false
   */
  parent?: boolean | undefined
  /** The value submitted with the form when the checkbox is unchecked. */
  uncheckedValue?: string | undefined
  /**
   * The checkbox's value. Identifies it within a Checkbox Group, falling back to `name` when omitted.
   * When submitting a form, a checked box submits `value`; with no `value`, it submits the native "on".
   */
  value?: string | undefined
  /**
   * Whether the rendered element is a native `<button>`.
   * @default false
   */
  nativeButton?: boolean | undefined
}

export interface CheckboxIndicatorProps extends PartProps<CheckboxIndicatorState> {
  /**
   * Whether to keep the element in the DOM when the checkbox is not checked.
   * @default false
   */
  keepMounted?: boolean | undefined
}
