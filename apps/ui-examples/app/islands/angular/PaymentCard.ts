import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { PaymentCard } from '@hamur/ui-angular/payment-card'

@Component({
  selector: 'payment-card-example',
  imports: [Field, PaymentCard],
  template: `
    <fieldset class="payment-card-group">
      <legend>Payment card</legend>
      <div hamurPaymentCardRoot class="payment-card">
        <div hamurFieldRoot class="field" validationMode="onBlur">
          <label hamurFieldLabel>Card number</label>
          <input hamurPaymentCardNumber class="input" />
          <p hamurFieldDescription class="muted payment-card-brand-line">
            <span hamurPaymentCardBrand></span>
          </p>
          <div hamurFieldError class="error" match="patternMismatch">
            Enter the whole card number.
          </div>
          <div hamurFieldError class="error" match="customError"></div>
        </div>
        <div class="payment-card-row">
          <div hamurFieldRoot class="field" validationMode="onBlur">
            <label hamurFieldLabel>Expiry date (MM/YY)</label>
            <input hamurPaymentCardExpiry class="input" />
            <p hamurFieldDescription class="muted">As printed on the card.</p>
            <div hamurFieldError class="error" match="patternMismatch">
              Enter the month and the year.
            </div>
            <div hamurFieldError class="error" match="customError"></div>
          </div>
          <div hamurFieldRoot class="field" validationMode="onBlur">
            <label hamurFieldLabel>Security code</label>
            <input hamurPaymentCardCvc class="input" />
            <p hamurFieldDescription class="muted">3 or 4 digits.</p>
            <div hamurFieldError class="error" match="patternMismatch">Enter the whole code.</div>
            <div hamurFieldError class="error" match="customError"></div>
          </div>
        </div>
        <div hamurFieldRoot class="field">
          <label hamurFieldLabel>Name on card</label>
          <input hamurFieldControl class="input" autocomplete="cc-name" />
        </div>
      </div>
    </fieldset>
  `,
})
export default class Example {}
