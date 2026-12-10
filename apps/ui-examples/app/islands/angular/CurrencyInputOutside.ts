import { Component } from '@angular/core'
import { CurrencyInput } from '@hamur/ui-angular/currency-input'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'currency-input-outside-example',
  imports: [CurrencyInput, Field],
  template: `
    <div hamurFieldRoot name="amount" class="field">
      <label hamurFieldLabel>Amount (EUR)</label>
      <div
        hamurCurrencyInputRoot
        class="currency-input currency-input-outside"
        currency="EUR"
        locale="de-DE"
        currencyPlacement="outside"
        defaultValue="1234.5"
      >
        <span hamurCurrencyInputSymbol class="currency-input-symbol"></span>
        <input hamurCurrencyInputInput class="input currency-input-input" />
      </div>
    </div>
  `,
})
export default class Example {}
