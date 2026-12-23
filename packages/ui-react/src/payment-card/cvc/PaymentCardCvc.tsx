'use client'
import type * as React from 'react'
import { paymentCardCvcPrimitive, paymentCardCvcTags } from '@hamur/ui-dom/payment-card'
import type { PaymentCardCvcChangeEventDetails } from '@hamur/ui-dom/payment-card'
import { createPaymentCardInput } from '../input/createPaymentCardInput'
import type {
  PaymentCardInputState,
  PaymentCardSharedInputProps,
} from '../input/PaymentCardInputProps'

/**
 * The security code, as long as the one of the number's brand. Renders an `<input>` element and a
 * hidden `<input>` beside.
 */
export const PaymentCardCvc = createPaymentCardInput(
  paymentCardCvcPrimitive,
  paymentCardCvcTags,
) as unknown as React.ForwardRefExoticComponent<
  Omit<PaymentCardCvc.Props, 'ref'> & React.RefAttributes<HTMLInputElement>
>

export interface PaymentCardCvcState extends PaymentCardInputState {}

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

export namespace PaymentCardCvc {
  export type State = PaymentCardCvcState
  export type Props = PaymentCardCvcProps
}
