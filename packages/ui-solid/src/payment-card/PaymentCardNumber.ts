import type { JSX } from '@solidjs/web'
import { paymentCardNumberPrimitive, paymentCardNumberTags } from '@hamur/ui-dom/payment-card'
import type { PaymentCardNumberChangeEventDetails } from '@hamur/ui-dom/payment-card'
import { createPaymentCardInput } from './createPaymentCardInput'
import type { PaymentCardInputState, PaymentCardSharedInputProps } from './PaymentCardInputProps'

/**
 * The card number, grouped as its brand prints it. Renders an `<input>` element and a hidden
 * `<input>` beside.
 */
export const PaymentCardNumber: (props: PaymentCardNumberProps) => JSX.Element =
  createPaymentCardInput(paymentCardNumberPrimitive, paymentCardNumberTags)

export interface PaymentCardNumberState extends PaymentCardInputState {}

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

export namespace PaymentCardNumber {
  export type State = PaymentCardNumberState
  export type Props = PaymentCardNumberProps
}
