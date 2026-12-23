'use client'
import type * as React from 'react'
import { paymentCardExpiryPrimitive, paymentCardExpiryTags } from '@hamur/ui-dom/payment-card'
import type { PaymentCardExpiryChangeEventDetails } from '@hamur/ui-dom/payment-card'
import { createPaymentCardInput } from '../input/createPaymentCardInput'
import type {
  PaymentCardInputState,
  PaymentCardSharedInputProps,
} from '../input/PaymentCardInputProps'

/**
 * The month and year the card expires in. Renders an `<input>` element and a hidden `<input>`
 * beside.
 */
export const PaymentCardExpiry = createPaymentCardInput(
  paymentCardExpiryPrimitive,
  paymentCardExpiryTags,
) as unknown as React.ForwardRefExoticComponent<
  Omit<PaymentCardExpiry.Props, 'ref'> & React.RefAttributes<HTMLInputElement>
>

export interface PaymentCardExpiryState extends PaymentCardInputState {}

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

export namespace PaymentCardExpiry {
  export type State = PaymentCardExpiryState
  export type Props = PaymentCardExpiryProps
}
