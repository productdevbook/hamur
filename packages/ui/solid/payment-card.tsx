import { omit } from 'solid-js'
import { PaymentCard as PaymentCardPrimitive } from '@hamur/ui-solid/payment-card'
import type {
  PaymentCardRootProps,
  PaymentCardNumberProps,
  PaymentCardExpiryProps,
  PaymentCardCvcProps,
  PaymentCardBrandProps,
} from '@hamur/ui-solid/payment-card'
import {
  paymentCardClassName,
  paymentCardNumberClassName,
  paymentCardExpiryClassName,
  paymentCardCvcClassName,
  paymentCardBrandClassName,
} from '../styles/payment-card.ts'
import { cn } from '../styles/utils.ts'

function PaymentCard(props: PaymentCardRootProps) {
  const rest = omit(props, 'class')
  return (
    <PaymentCardPrimitive.Root
      data-slot="payment-card"
      class={cn(paymentCardClassName, props.class)}
      {...rest}
    />
  )
}

function PaymentCardNumber(props: PaymentCardNumberProps) {
  const rest = omit(props, 'class')
  return (
    <PaymentCardPrimitive.Number
      data-slot="payment-card-number"
      class={cn(paymentCardNumberClassName, props.class)}
      {...rest}
    />
  )
}

function PaymentCardExpiry(props: PaymentCardExpiryProps) {
  const rest = omit(props, 'class')
  return (
    <PaymentCardPrimitive.Expiry
      data-slot="payment-card-expiry"
      class={cn(paymentCardExpiryClassName, props.class)}
      {...rest}
    />
  )
}

function PaymentCardCvc(props: PaymentCardCvcProps) {
  const rest = omit(props, 'class')
  return (
    <PaymentCardPrimitive.Cvc
      data-slot="payment-card-cvc"
      class={cn(paymentCardCvcClassName, props.class)}
      {...rest}
    />
  )
}

function PaymentCardBrand(props: PaymentCardBrandProps) {
  const rest = omit(props, 'class')
  return (
    <PaymentCardPrimitive.Brand
      data-slot="payment-card-brand"
      class={cn(paymentCardBrandClassName, props.class)}
      {...rest}
    />
  )
}

export { PaymentCard, PaymentCardBrand, PaymentCardCvc, PaymentCardExpiry, PaymentCardNumber }
