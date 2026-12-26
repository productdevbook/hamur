import { Component } from '@angular/core'
import {
  PaymentCard,
  PaymentCardBrand,
  PaymentCardCvc,
  PaymentCardExpiry,
  PaymentCardNumber,
} from '@hamur/ui/angular/payment-card/payment-card'

@Component({
  selector: 'ui-payment-card-demo',
  imports: [PaymentCard, PaymentCardBrand, PaymentCardCvc, PaymentCardExpiry, PaymentCardNumber],
  template: `
    <div uiPaymentCard class="max-w-72">
      <label class="col-span-full grid gap-2">
        <span class="flex items-center">Card number<span uiPaymentCardBrand></span></span>
        <input uiPaymentCardNumber defaultValue="4242" />
      </label>
      <label class="grid gap-2">Expiry date<input uiPaymentCardExpiry /></label>
      <label class="grid gap-2">Security code<input uiPaymentCardCvc /></label>
    </div>
  `,
})
export default class Example {}
