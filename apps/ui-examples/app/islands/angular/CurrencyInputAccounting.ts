import { Component } from '@angular/core'
import { CurrencyInput } from '@hamur/ui-angular/currency-input'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'currency-input-accounting-example',
  imports: [CurrencyInput, Field],
  template: `
    <div hamurFieldRoot name="balance" class="field">
      <label hamurFieldLabel>Balance</label>
      <div
        hamurCurrencyInputRoot
        class="currency-input"
        currency="USD"
        locale="en-US"
        [format]="{ currencySign: 'accounting' }"
        defaultValue="-1234.5"
      >
        <input hamurCurrencyInputInput class="input currency-input-input" />
      </div>
      <p hamurFieldDescription class="muted">
        Negative amounts are shown in parentheses; type - or ( to change the sign.
      </p>
    </div>
  `,
})
export default class Example {}
