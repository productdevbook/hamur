import {
  PaymentCard,
  PaymentCardBrand,
  PaymentCardCvc,
  PaymentCardExpiry,
  PaymentCardNumber,
} from '@hamur/ui/react/payment-card'

export default function PaymentCardDemo() {
  return (
    <PaymentCard className="max-w-72">
      <label className="col-span-full grid gap-2">
        <span className="flex items-center">
          Card number
          <PaymentCardBrand />
        </span>
        <PaymentCardNumber defaultValue="4242" />
      </label>
      <label className="grid gap-2">
        Expiry date
        <PaymentCardExpiry />
      </label>
      <label className="grid gap-2">
        Security code
        <PaymentCardCvc />
      </label>
    </PaymentCard>
  )
}
