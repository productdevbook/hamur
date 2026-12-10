import type { Snippet } from 'svelte'
import type { HTMLInputAttributes } from 'svelte/elements'
import type {
  CurrencyInputChangeEventDetails,
  CurrencyInputChangeEventReason,
  CurrencyInputCommitEventDetails,
  CurrencyInputCommitEventReason,
  CurrencyInputFormat,
  CurrencyInputInvalidEventDetails,
  CurrencyInputInvalidEventReason,
  CurrencyInputPlacement,
  CurrencyInputRootState,
  CurrencyInputSymbolState,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type { CurrencyInputRootState, CurrencyInputSymbolState }
export type CurrencyInputInputState = CurrencyInputRootState
export type CurrencyInputRootChangeEventReason = CurrencyInputChangeEventReason
export type CurrencyInputRootChangeEventDetails = CurrencyInputChangeEventDetails
export type CurrencyInputRootCommitEventReason = CurrencyInputCommitEventReason
export type CurrencyInputRootCommitEventDetails = CurrencyInputCommitEventDetails
export type CurrencyInputRootInvalidEventReason = CurrencyInputInvalidEventReason
export type CurrencyInputRootInvalidEventDetails = CurrencyInputInvalidEventDetails

export interface CurrencyInputRootProps extends PartProps<CurrencyInputRootState> {
  /** The ISO 4217 code of the currency, such as `'USD'`. */
  currency: string
  /** The locale that formats the amount. Defaults to the runtime's locale. */
  locale?: Intl.LocalesArgument | undefined
  /**
   * `Intl.NumberFormat` options: `currencyDisplay`, `currencySign`, `useGrouping`,
   * `minimumFractionDigits`, `maximumFractionDigits` and `roundingMode`.
   */
  format?: CurrencyInputFormat | undefined
  /**
   * Whether the currency text is part of the input's text, or drawn by `CurrencyInput.Symbol`
   * outside it.
   * @default 'inline'
   */
  currencyPlacement?: CurrencyInputPlacement | undefined
  /**
   * The amount as a canonical decimal string, `null` when empty.
   * This is the controlled counterpart of `defaultValue`.
   */
  value?: string | null | undefined
  /**
   * The amount when the component is initially rendered, and the amount a form reset restores.
   * This is the uncontrolled counterpart of `value`.
   * @default null
   */
  defaultValue?: string | null | undefined
  /**
   * Callback fired when the amount changes. `eventDetails.formattedValue` holds the formatted
   * text.
   */
  onValueChange?:
    | ((value: string | null, eventDetails: CurrencyInputRootChangeEventDetails) => void)
    | undefined
  /** Callback fired when the input loses focus after the user changed the amount. */
  onValueCommitted?:
    | ((value: string | null, eventDetails: CurrencyInputRootCommitEventDetails) => void)
    | undefined
  /**
   * Callback fired when typed, pasted or dropped text is refused. The `value` argument is the
   * text with the data put in at the selection.
   */
  onValueInvalid?:
    | ((value: string, eventDetails: CurrencyInputRootInvalidEventDetails) => void)
    | undefined
  /**
   * The smallest valid amount. The form reports `rangeUnderflow` below it; nothing is clamped.
   * A minimum of zero or more refuses the minus sign.
   */
  min?: string | number | undefined
  /** The largest valid amount. The form reports `rangeOverflow` above it; nothing is clamped. */
  max?: string | number | undefined
  /**
   * Whether the input shows the plain amount while focused and the formatted text otherwise.
   * @default false
   */
  formatOnBlur?: boolean | undefined
  /**
   * Whether typed digits fill the amount from its last fraction digit, so typing `1` `0` `2` `5`
   * gives `10.25`.
   * @default false
   */
  fixedDecimalEntry?: boolean | undefined
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /** The `id` of the `form` element the hidden input belongs to. */
  form?: string | undefined
  /**
   * Whether the user must enter a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the value.
   * @default false
   */
  readOnly?: boolean | undefined
  /** A ref to the hidden input that holds the form value. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
}

export interface CurrencyInputInputProps
  extends
    PartProps<CurrencyInputInputState>,
    Omit<
      HTMLInputAttributes,
      | keyof PartProps
      | 'id'
      | 'type'
      | 'inputmode'
      | 'autocomplete'
      | 'autocorrect'
      | 'spellcheck'
      | 'value'
      | 'defaultValue'
      | 'name'
      | 'required'
      | 'disabled'
      | 'min'
      | 'max'
      | 'step'
      | 'pattern'
      | 'minlength'
      | 'maxlength'
    > {
  id?: string | undefined
  /**
   * The input's type. Any other value than `'text'` renders `'text'`, since the caret is placed
   * with the selection API.
   * @default 'text'
   */
  type?: 'text' | undefined
  /**
   * The virtual keyboard to show. Derived from the device, the precision and whether negatives
   * are allowed when not given.
   */
  inputMode?:
    | 'none'
    | 'text'
    | 'tel'
    | 'url'
    | 'email'
    | 'numeric'
    | 'decimal'
    | 'search'
    | undefined
  /**
   * The `autocomplete` hint, such as `'transaction-amount'`.
   * @default 'off'
   */
  autoComplete?: string | undefined
  /**
   * The `autocorrect` hint for virtual keyboards.
   * @default 'off'
   */
  autoCorrect?: string | undefined
  /**
   * Whether the browser checks the spelling of the value.
   * @default false
   */
  spellCheck?: boolean | 'true' | 'false' | undefined
}

export interface CurrencyInputSymbolProps extends Omit<
  PartProps<CurrencyInputSymbolState>,
  'children'
> {
  /** Replaces the currency text; called with the state, which holds `symbol` and `side`. */
  children?: Snippet<[CurrencyInputSymbolState]> | undefined
}
