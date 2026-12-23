import { Component, computed, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { PaymentCard } from '@hamur/ui-angular/payment-card'

@Component({
  selector: 'payment-card-auto-advance-example',
  imports: [Field, PaymentCard],
  template: `
    <div class="stack">
      <p class="muted">
        Focus moves on once a field is full. Backspace in an empty field goes back.
      </p>
      <fieldset class="payment-card-group">
        <legend>Payment card</legend>
        <div
          hamurPaymentCardRoot
          class="payment-card"
          autoAdvance
          (brandChange)="amex.set($event.value === 'american-express')"
        >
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
              <p hamurFieldDescription class="muted">{{ codeHint() }}</p>
              <div hamurFieldError class="error" match="patternMismatch">Enter the whole code.</div>
              <div hamurFieldError class="error" match="customError"></div>
            </div>
          </div>
        </div>
      </fieldset>
    </div>
  `,
})
export default class Example {
  amex = signal(false)
  codeHint = computed(() =>
    this.amex() ? 'On the front of the card, 4 digits.' : 'On the back of the card, 3 digits.',
  )
}
