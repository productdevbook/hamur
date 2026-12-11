import { Component } from '@angular/core'
import { CurrencyInput } from '@hamur/ui-angular/currency-input'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'currency-input-validation-example',
  imports: [CurrencyInput, Field],
  template: `
    <div hamurFieldRoot name="transfer" class="field" validationMode="onBlur">
      <label hamurFieldLabel>Transfer</label>
      <div
        hamurCurrencyInputRoot
        class="currency-input"
        currency="USD"
        locale="en-US"
        min="10"
        max="5000"
      >
        <input
          hamurCurrencyInputInput
          class="input currency-input-input"
          [autoComplete]="'transaction-amount'"
        />
      </div>
      <p hamurFieldDescription class="muted">From $10.00 to $5,000.00.</p>
      <div hamurFieldError class="error" match="rangeUnderflow">
        The smallest transfer is $10.00.
      </div>
      <div hamurFieldError class="error" match="rangeOverflow">
        The largest transfer is $5,000.00.
      </div>
    </div>
  `,
})
export default class Example {}
