import type { JSX } from '@solidjs/web'
import type { PaymentCardInputEventDetails } from '@hamur/ui-dom/payment-card'
import type { PartProps } from '../internals/Element'
import type { RefInput } from '../internals/refs'

export interface PaymentCardInputState {
  /** The id of the number's brand, `null` while it is not certain. */
  brand: string | null
  /** Whether the value is whole. */
  complete: boolean
  /** Whether the input has a value. */
  filled: boolean
  /** Whether the input is focused. */
  focused: boolean
  /** Whether the input is disabled. */
  disabled: boolean
  /** Whether the input is read-only. */
  readOnly: boolean
  /** Whether a value is required to submit the form. */
  required: boolean
  /** Whether the field has been touched. */
  touched: boolean
  /** Whether the field's value has changed. */
  dirty: boolean
  /** Whether the field is valid, `null` before it was validated. */
  valid: boolean | null
}

export interface PaymentCardSharedInputProps
  extends
    PartProps<PaymentCardInputState>,
    Omit<
      JSX.InputHTMLAttributes<HTMLInputElement>,
      | 'class'
      | 'style'
      | 'ref'
      | 'children'
      | 'type'
      | 'value'
      | 'defaultValue'
      | 'name'
      | 'form'
      | 'required'
      | 'disabled'
      | 'readonly'
      | 'maxLength'
      | 'maxlength'
      | 'placeholder'
      | 'autocomplete'
    > {
  /**
   * Callback fired after `onValueChange` when an edit completes the value.
   */
  onValueComplete?:
    | ((value: string, eventDetails: PaymentCardInputEventDetails) => void)
    | undefined
  /**
   * Callback fired when typed, pasted or dropped text has characters the input rejects.
   */
  onValueInvalid?: ((value: string, eventDetails: PaymentCardInputEventDetails) => void) | undefined
  /**
   * Identifies the field when a form is submitted. With a name, the card data is sent to your
   * server; leave it out to keep it in the page.
   */
  name?: string | undefined
  /**
   * The `id` of the `form` element the hidden input belongs to.
   */
  form?: string | undefined
  /**
   * Whether the user must enter a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * A ref to the hidden input that holds the form value.
   */
  inputRef?: RefInput<HTMLInputElement>
}
