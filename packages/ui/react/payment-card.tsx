'use client'

import { PaymentCard as PaymentCardPrimitive } from '@hamur/ui-react/payment-card'
import {
  paymentCardClassName,
  paymentCardNumberClassName,
  paymentCardExpiryClassName,
  paymentCardCvcClassName,
  paymentCardBrandClassName,
} from '../styles/payment-card.ts'
import { cn } from '../styles/utils.ts'

function PaymentCard({ className, ...props }: PaymentCardPrimitive.Root.Props) {
  return (
    <PaymentCardPrimitive.Root
      data-slot="payment-card"
      className={cn(paymentCardClassName, className)}
      {...props}
    />
  )
}

function PaymentCardNumber({ className, ...props }: PaymentCardPrimitive.Number.Props) {
  return (
    <PaymentCardPrimitive.Number
      data-slot="payment-card-number"
      className={cn(paymentCardNumberClassName, className)}
      {...props}
    />
  )
}

function PaymentCardExpiry({ className, ...props }: PaymentCardPrimitive.Expiry.Props) {
  return (
    <PaymentCardPrimitive.Expiry
      data-slot="payment-card-expiry"
      className={cn(paymentCardExpiryClassName, className)}
      {...props}
    />
  )
}

function PaymentCardCvc({ className, ...props }: PaymentCardPrimitive.Cvc.Props) {
  return (
    <PaymentCardPrimitive.Cvc
      data-slot="payment-card-cvc"
      className={cn(paymentCardCvcClassName, className)}
      {...props}
    />
  )
}

function PaymentCardBrand({ className, ...props }: PaymentCardPrimitive.Brand.Props) {
  return (
    <PaymentCardPrimitive.Brand
      data-slot="payment-card-brand"
      className={cn(paymentCardBrandClassName, className)}
      {...props}
    />
  )
}

export { PaymentCard, PaymentCardBrand, PaymentCardCvc, PaymentCardExpiry, PaymentCardNumber }
