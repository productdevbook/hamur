import type { Snippet } from 'svelte'
import type { HTMLInputAttributes } from 'svelte/elements'
import type { PaymentCardBrandInfo, PaymentCardLabels } from '@hamur/ui-core'
import type {
  PaymentCardBrandChangeEventDetails,
  PaymentCardCvcChangeEventDetails,
  PaymentCardExpiryChangeEventDetails,
  PaymentCardInputEventDetails,
  PaymentCardNumberChangeEventDetails,
} from '@hamur/ui-dom/payment-card'
import type { PartProps } from '../internals/primitive.svelte'

export interface PaymentCardRootState {
  /** The id of the number's brand, `null` while it is not certain. */
  brand: string | null
  /** Whether the card is disabled. */
  disabled: boolean
  /** Whether the card is read-only. */
  readOnly: boolean
}

export interface PaymentCardBrandState extends PaymentCardRootState {
  /** The name of the brand, empty while it is not certain. */
  label: string
}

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

export type PaymentCardNumberState = PaymentCardInputState
export type PaymentCardExpiryState = PaymentCardInputState
export type PaymentCardCvcState = PaymentCardInputState

export interface PaymentCardRootProps extends PartProps<PaymentCardRootState> {
  /**
   * The brands a number is recognized as: their name, prefixes, lengths, grouping and the length
   * of the security code. Replaces the built-in table.
   */
  brands?: readonly PaymentCardBrandInfo[] | undefined
  /**
   * The ids of the brands that are accepted; a number of another one is invalid. Every brand by
   * default.
   */
  acceptedBrands?: readonly string[] | undefined
  /**
   * Callback fired when the number is recognized as another brand, with its id, or `null` while
   * it is not certain. Not fired for the initial value.
   */
  onBrandChange?:
    | ((brand: string | null, eventDetails: PaymentCardBrandChangeEventDetails) => void)
    | undefined
  /**
   * Whether focus moves to the next input of the card once a typed digit completes a value that
   * nothing can follow, and back on Backspace in an empty one. Tell people so in visible text.
   * @default false
   */
  autoAdvance?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the values.
   * @default false
   */
  readOnly?: boolean | undefined
  /** The names of the brands by id, and the messages of the errors. */
  labels?: Partial<PaymentCardLabels> | undefined
}

export interface PaymentCardBrandProps extends Omit<PartProps<PaymentCardBrandState>, 'children'> {
  /** Replaces the brand's name; called with the state. */
  children?: Snippet<[PaymentCardBrandState]> | undefined
}

interface PaymentCardSharedInputProps
  extends
    PartProps<PaymentCardInputState>,
    Omit<
      HTMLInputAttributes,
      | keyof PartProps
      | 'type'
      | 'value'
      | 'defaultValue'
      | 'name'
      | 'form'
      | 'required'
      | 'disabled'
      | 'readonly'
      | 'maxlength'
      | 'placeholder'
      | 'autocomplete'
    > {
  /** Callback fired after `onValueChange` when an edit completes the value. */
  onValueComplete?:
    | ((value: string, eventDetails: PaymentCardInputEventDetails) => void)
    | undefined
  /** Callback fired when typed, pasted or dropped text has characters the input rejects. */
  onValueInvalid?: ((value: string, eventDetails: PaymentCardInputEventDetails) => void) | undefined
  /**
   * Identifies the field when a form is submitted. With a name, the card data is sent to your
   * server; leave it out to keep it in the page.
   */
  name?: string | undefined
  /** The `id` of the `form` element the hidden input belongs to. */
  form?: string | undefined
  /**
   * Whether the user must enter a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /** A ref to the hidden input that holds the form value. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
}

export interface PaymentCardNumberProps extends PaymentCardSharedInputProps {
  /**
   * The digits of the card number.
   * This is the controlled counterpart of `defaultValue`.
   */
  value?: string | undefined
  /**
   * The digits when the component is initially rendered, and the value a form reset restores.
   * This is the uncontrolled counterpart of `value`.
   * @default ''
   */
  defaultValue?: string | undefined
  /**
   * Callback fired when the value changes. `eventDetails.complete` says whether it is whole and
   * `eventDetails.error` what is wrong with it.
   */
  onValueChange?:
    | ((value: string, eventDetails: PaymentCardNumberChangeEventDetails) => void)
    | undefined
  /**
   * The autofill token.
   * @default 'cc-number'
   */
  autoComplete?: string | undefined
}

export interface PaymentCardExpiryProps extends PaymentCardSharedInputProps {
  /**
   * The digits of the expiry date, `MMYY`.
   * This is the controlled counterpart of `defaultValue`.
   */
  value?: string | undefined
  /**
   * The digits when the component is initially rendered, and the value a form reset restores.
   * This is the uncontrolled counterpart of `value`.
   * @default ''
   */
  defaultValue?: string | undefined
  /**
   * Callback fired when the value changes. `eventDetails.complete` says whether it is whole and
   * `eventDetails.error` what is wrong with it.
   */
  onValueChange?:
    | ((value: string, eventDetails: PaymentCardExpiryChangeEventDetails) => void)
    | undefined
  /**
   * The autofill token.
   * @default 'cc-exp'
   */
  autoComplete?: string | undefined
  /**
   * The most years from this one a card may expire in.
   * @default 19
   */
  maxYears?: number | undefined
  /**
   * The format, which browsers also read to choose the one they fill in.
   * @default 'MM/YY'
   */
  placeholder?: string | undefined
}

export interface PaymentCardCvcProps extends PaymentCardSharedInputProps {
  /**
   * The digits of the security code.
   * This is the controlled counterpart of `defaultValue`.
   */
  value?: string | undefined
  /**
   * The digits when the component is initially rendered, and the value a form reset restores.
   * This is the uncontrolled counterpart of `value`.
   * @default ''
   */
  defaultValue?: string | undefined
  /**
   * Callback fired when the value changes. `eventDetails.complete` says whether it is whole and
   * `eventDetails.error` what is wrong with it.
   */
  onValueChange?:
    | ((value: string, eventDetails: PaymentCardCvcChangeEventDetails) => void)
    | undefined
  /**
   * The autofill token.
   * @default 'cc-csc'
   */
  autoComplete?: string | undefined
  /**
   * The input's type: `password` hides the code as it is typed.
   * @default 'text'
   */
  type?: 'text' | 'password' | undefined
}
