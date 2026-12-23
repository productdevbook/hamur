import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { PaymentCard } from '@hamur/ui-angular/payment-card'

@Component({
  selector: 'payment-card-form-example',
  imports: [Field, Form, PaymentCard],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <p class="muted">
        Naming the fields sends the card details to your server. Try 4111 1111 1111 1111.
      </p>
      <fieldset class="payment-card-group">
        <legend>Payment card</legend>
        <div hamurPaymentCardRoot class="payment-card" [acceptedBrands]="acceptedBrands">
          <div hamurFieldRoot name="card-number" class="field" validationMode="onBlur">
            <label hamurFieldLabel>Card number</label>
            <input hamurPaymentCardNumber class="input" required />
            <p hamurFieldDescription class="muted">Visa, Mastercard or American Express.</p>
            <div hamurFieldError class="error" match="valueMissing">Enter the card number.</div>
            <div hamurFieldError class="error" match="patternMismatch">
              Enter the whole card number.
            </div>
            <div hamurFieldError class="error" match="customError"></div>
          </div>
          <div class="payment-card-row">
            <div hamurFieldRoot name="card-expiry" class="field" validationMode="onBlur">
              <label hamurFieldLabel>Expiry date (MM/YY)</label>
              <input hamurPaymentCardExpiry class="input" required />
              <p hamurFieldDescription class="muted">As printed on the card.</p>
              <div hamurFieldError class="error" match="valueMissing">Enter the expiry date.</div>
              <div hamurFieldError class="error" match="patternMismatch">
                Enter the month and the year.
              </div>
              <div hamurFieldError class="error" match="customError"></div>
            </div>
            <div hamurFieldRoot name="card-cvc" class="field" validationMode="onBlur">
              <label hamurFieldLabel>Security code</label>
              <input hamurPaymentCardCvc class="input" required />
              <p hamurFieldDescription class="muted">3 or 4 digits.</p>
              <div hamurFieldError class="error" match="valueMissing">Enter the security code.</div>
              <div hamurFieldError class="error" match="patternMismatch">Enter the whole code.</div>
              <div hamurFieldError class="error" match="customError"></div>
            </div>
          </div>
          <div hamurFieldRoot name="card-name" class="field">
            <label hamurFieldLabel>Name on card</label>
            <input hamurFieldControl class="input" autocomplete="cc-name" />
          </div>
        </div>
      </fieldset>
      <div class="row">
        <button class="button" type="submit">Pay</button>
        <button class="button" type="reset" (click)="submitted.set('')">Reset</button>
      </div>
      @if (submitted()) {
        <p class="output">Card ending in {{ submitted() }} submitted.</p>
      }
    </form>
  `,
})
export default class Example {
  acceptedBrands = ['visa', 'mastercard', 'american-express']
  submitted = signal('')

  onFormSubmit(event: Event) {
    const form = event.target as HTMLFormElement
    this.submitted.set(String(new FormData(form).get('card-number')).slice(-4))
  }
}
