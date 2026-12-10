import type {
  ActionDetails,
  ChangeEventDetails,
  FieldRootState,
  RadioGroupActionState,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type RadioGroupChangeEventReason = 'none'
export type RadioGroupChangeEventDetails = ChangeEventDetails<'none'>

export interface RadioGroupState extends FieldRootState, RadioGroupActionState {
  /** Whether the user should be unable to select a different radio button in the group. */
  readOnly: boolean
  /** Whether the user must tick a radio button within the group before submitting a form. */
  required: boolean
}

export interface RadioGroupProps<Value = any> extends PartProps<RadioGroupState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to select a different radio button in the group.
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
  /** Identifies the form that owns the radio inputs. Useful when the group is rendered outside the form. */
  form?: string | undefined
  /**
   * The controlled value of the radio item that should be currently selected.
   * To render an uncontrolled radio group, use the `defaultValue` prop instead.
   */
  value?: Value | undefined
  /**
   * The uncontrolled value of the radio button that should be initially selected.
   * To render a controlled radio group, use the `value` prop instead.
   */
  defaultValue?: Value | undefined
  /** Called when the value changes. Call `details.cancel()` to keep the old value. */
  onValueChange?: ((value: Value, details: RadioGroupChangeEventDetails) => void) | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the group shows the new value and has `data-pending`;
   * when it rejects, the group shows the last confirmed value again.
   */
  valueChangeAction?:
    | ((value: Value, details: ActionDetails<RadioGroupChangeEventDetails>) => unknown)
    | undefined
  /** Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`. */
  onActionError?: ((error: unknown, details: RadioGroupChangeEventDetails) => void) | undefined
  /** A ref to access the hidden input element. Its `current` is set to the checked (else the first enabled) radio's input. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
  id?: string | undefined
}

export type RadioGroupRootProps<Value = any> = RadioGroupProps<Value>
