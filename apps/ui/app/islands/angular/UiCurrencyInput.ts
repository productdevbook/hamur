import { Component } from '@angular/core'
import {
  CurrencyInput,
  CurrencyInputInput,
  CurrencyInputSymbol,
} from '@hamur/ui/angular/currency-input/currency-input'
import { Field, FieldDescription, FieldLabel } from '@hamur/ui/angular/field/field'

@Component({
  selector: 'ui-currency-input-demo',
  imports: [
    CurrencyInput,
    CurrencyInputInput,
    CurrencyInputSymbol,
    Field,
    FieldDescription,
    FieldLabel,
  ],
  template: `
    <div uiField class="w-64">
      <label uiFieldLabel>Amount (USD)</label>
      <div
        uiCurrencyInput
        name="amount"
        currency="USD"
        locale="en-US"
        currencyPlacement="outside"
        defaultValue="1234.5"
        max="5000"
      >
        <span uiCurrencyInputSymbol></span>
        <input uiCurrencyInputInput autoComplete="transaction-amount" />
      </div>
      <p uiFieldDescription>Up to $5,000.00</p>
    </div>
  `,
})
export default class Example {}
