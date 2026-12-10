import { Component } from '@angular/core'
import { CurrencyInput } from '@hamur/ui-angular/currency-input'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'currency-input-fixed-decimal-example',
  imports: [CurrencyInput, Field],
  template: `
    <div hamurFieldRoot name="tip" class="field">
      <label hamurFieldLabel>Tip</label>
      <div
        hamurCurrencyInputRoot
        class="currency-input"
        currency="USD"
        locale="en-US"
        min="0"
        fixedDecimalEntry
      >
        <input hamurCurrencyInputInput class="input currency-input-input" />
      </div>
      <p hamurFieldDescription class="muted">Type the cents too: 1025 is $10.25.</p>
    </div>
  `,
})
export default class Example {}
