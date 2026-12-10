import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { currencyInputPrimitive, currencyInputTags } from '@hamur/ui-dom/currency-input'
import type {
  CurrencyInputChangeEventDetails,
  CurrencyInputChangeEventReason,
  CurrencyInputCommitEventDetails,
  CurrencyInputCommitEventReason,
  CurrencyInputFormat,
  CurrencyInputInvalidEventDetails,
  CurrencyInputInvalidEventReason,
  CurrencyInputPlacement,
  FieldRootState,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { LabelableRootContext, useLabelableContext } from '../internals/field'
import { createLabelable } from '../internals/labelable'
import { createParts } from '../internals/primitive'
import { formattedControl } from '../internals/primitive-form'
import type { RefInput } from '../internals/refs'

export const parts = createParts(
  currencyInputPrimitive,
  currencyInputTags,
  formattedControl,
  (props) => () => ({ hasValueChangeHandler: props.onValueChange !== undefined }),
)

/**
 * Groups the currency input and its symbol, holds the amount, and renders the hidden input the
 * form submits.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Currency Input](https://base-ui.com/react/components/currency-input)
 */
export function CurrencyInputRoot(props: CurrencyInputRootProps): JSX.Element {
  const content = () => createComponent(parts.Root, props as never)
  // The Input's id is the labelable scope's: a Field's, or the Root's own outside one.
  if (useLabelableContext().provided) return content()
  return createComponent(LabelableRootContext, {
    value: createLabelable(),
    get children() {
      return content()
    },
  })
}

export interface CurrencyInputRootState extends FieldRootState {
  /**
   * The amount as a canonical decimal string, `null` when empty.
   */
  value: string | null
  /**
   * The amount formatted as the input shows it.
   */
  formattedValue: string
  /**
   * The ISO 4217 code of the currency.
   */
  currency: string
  /**
   * Whether the amount is below zero.
   */
  negative: boolean
  /**
   * Whether the user should be unable to change the value.
   */
  readOnly: boolean
  /**
   * Whether the user must enter a value before submitting a form.
   */
  required: boolean
}

export interface CurrencyInputRootProps
  extends
    PartProps<CurrencyInputRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'defaultValue' | 'value'
    > {
  /**
   * The ISO 4217 code of the currency, such as `'USD'`.
   */
  currency: string
  /**
   * The locale that formats the amount. Defaults to the runtime's locale.
   */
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
  /**
   * Callback fired when the input loses focus after the user changed the amount.
   */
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
  /**
   * The largest valid amount. The form reports `rangeOverflow` above it; nothing is clamped.
   */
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
  /**
   * Identifies the field when a form is submitted.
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
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the value.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * A ref to the hidden input that holds the form value.
   */
  inputRef?: RefInput<HTMLInputElement>
}

export type CurrencyInputRootChangeEventReason = CurrencyInputChangeEventReason
export type CurrencyInputRootChangeEventDetails = CurrencyInputChangeEventDetails
export type CurrencyInputRootCommitEventReason = CurrencyInputCommitEventReason
export type CurrencyInputRootCommitEventDetails = CurrencyInputCommitEventDetails
export type CurrencyInputRootInvalidEventReason = CurrencyInputInvalidEventReason
export type CurrencyInputRootInvalidEventDetails = CurrencyInputInvalidEventDetails

export namespace CurrencyInputRoot {
  export type State = CurrencyInputRootState
  export type Props = CurrencyInputRootProps
  export type ChangeEventReason = CurrencyInputRootChangeEventReason
  export type ChangeEventDetails = CurrencyInputRootChangeEventDetails
  export type CommitEventReason = CurrencyInputRootCommitEventReason
  export type CommitEventDetails = CurrencyInputRootCommitEventDetails
  export type InvalidEventReason = CurrencyInputRootInvalidEventReason
  export type InvalidEventDetails = CurrencyInputRootInvalidEventDetails
}
