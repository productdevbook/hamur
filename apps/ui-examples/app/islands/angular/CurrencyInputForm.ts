import { Component, signal } from '@angular/core'
import { CurrencyInput } from '@hamur/ui-angular/currency-input'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'

@Component({
  selector: 'currency-input-form-example',
  imports: [CurrencyInput, Field, Form],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="amount" class="field">
        <label hamurFieldLabel>Amount</label>
        <div
          hamurCurrencyInputRoot
          class="currency-input"
          currency="USD"
          locale="en-US"
          min="0"
          max="5000"
          defaultValue="250"
          required
        >
          <input
            hamurCurrencyInputInput
            class="input currency-input-input"
            [autoComplete]="'transaction-amount'"
          />
        </div>
        <p hamurFieldDescription class="muted">Up to $5,000.00.</p>
        <div hamurFieldError class="error" match="valueMissing">Enter an amount.</div>
        <div hamurFieldError class="error" match="rangeOverflow">Enter at most $5,000.00.</div>
      </div>
      <div class="row">
        <button class="button" type="submit">Send</button>
        <button class="button" type="reset" (click)="submitted.set('')">Reset</button>
      </div>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  submitted = signal('')

  onFormSubmit(event: Event) {
    const form = event.target as HTMLFormElement
    this.submitted.set([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
  }
}
