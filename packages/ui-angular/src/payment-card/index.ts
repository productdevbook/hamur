import type {
  PaymentCardBrandChangeEventDetails,
  PaymentCardCvcChangeEventDetails,
  PaymentCardExpiryChangeEventDetails,
  PaymentCardInputEventDetails,
  PaymentCardNumberChangeEventDetails,
} from '@hamur/ui-dom/payment-card'
import { PaymentCardCvc } from './cvc'
import { PaymentCardExpiry } from './expiry'
import { PaymentCardNumber } from './number'
import { PaymentCardBrand, PaymentCardRoot } from './parts'

export { PaymentCardBrand, PaymentCardCvc, PaymentCardExpiry, PaymentCardNumber, PaymentCardRoot }
export type { PaymentCardCvcState } from './cvc'
export type { PaymentCardExpiryState } from './expiry'
export type { PaymentCardNumberState } from './number'
export type { PaymentCardBrandState, PaymentCardRootState } from './parts'
export { PAYMENT_CARD_BRANDS } from '@hamur/ui-core'
export type { PaymentCardBrandInfo, PaymentCardError, PaymentCardLabels } from '@hamur/ui-core'
export type {
  PaymentCardBrandChangeEventDetails,
  PaymentCardCvcChangeEventDetails,
  PaymentCardExpiryChangeEventDetails,
  PaymentCardInputEventDetails,
  PaymentCardNumberChangeEventDetails,
} from '@hamur/ui-dom/payment-card'

export interface PaymentCardBrandChangeEvent {
  value: string | null
  details: PaymentCardBrandChangeEventDetails
}
export interface PaymentCardNumberValueChangeEvent {
  value: string
  details: PaymentCardNumberChangeEventDetails
}
export interface PaymentCardExpiryValueChangeEvent {
  value: string
  details: PaymentCardExpiryChangeEventDetails
}
export interface PaymentCardCvcValueChangeEvent {
  value: string
  details: PaymentCardCvcChangeEventDetails
}
export interface PaymentCardInputValueEvent {
  value: string
  details: PaymentCardInputEventDetails
}

/** Every part of the payment card, for `imports: [PaymentCard]`. */
export const PaymentCard = [
  PaymentCardRoot,
  PaymentCardNumber,
  PaymentCardExpiry,
  PaymentCardCvc,
  PaymentCardBrand,
] as const
