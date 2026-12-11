import { Component } from '@angular/core'
import { CurrencyInput } from '@hamur/ui-angular/currency-input'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'currency-input-example',
  imports: [CurrencyInput, Field],
  template: `
    <div hamurFieldRoot name="price" class="field">
      <label hamurFieldLabel>Price</label>
      <div hamurCurrencyInputRoot class="currency-input" currency="USD" locale="en-US" min="0">
        <input
          hamurCurrencyInputInput
          class="input currency-input-input"
          [autoComplete]="'transaction-amount'"
        />
      </div>
      <p hamurFieldDescription class="muted">In US dollars.</p>
    </div>
  `,
})
export default class Example {}
