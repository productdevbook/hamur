import { Component, signal } from '@angular/core'
import { CurrencyInput, formatCurrencyInput } from '@hamur/ui-angular/currency-input'
import { Field } from '@hamur/ui-angular/field'

const currencyNames = new Intl.DisplayNames('en-US', { type: 'currency' })

@Component({
  selector: 'currency-input-transfer-example',
  imports: [CurrencyInput, Field],
  template: `
    <div class="stack">
      <label class="field">
        Currency
        <select
          class="input currency-input-currency"
          autocomplete="transaction-currency"
          (change)="currency.set($any($event.target).value)"
        >
          @for (code of currencies; track code) {
            <option [value]="code" [attr.selected]="code === currency() ? '' : null">
              {{ nameOf(code) }}
            </option>
          }
        </select>
      </label>
      <div hamurFieldRoot name="amount" class="field">
        <label hamurFieldLabel>Amount</label>
        <div
          hamurCurrencyInputRoot
          class="currency-input"
          [currency]="currency()"
          locale="en-US"
          min="0"
          [value]="value()"
          (valueChange)="changed($event.value, $event.details)"
        >
          <input
            hamurCurrencyInputInput
            class="input currency-input-input"
            [autoComplete]="'transaction-amount'"
          />
        </div>
        <p hamurFieldDescription class="muted">Each currency keeps its own number of decimals.</p>
      </div>
      <p class="muted currency-input-value">Value: {{ value() ?? '(empty)' }}</p>
      <p class="muted currency-input-change">Last change: {{ change() }}</p>
      <p class="muted currency-input-summary">You send: {{ summary() || 'nothing' }}</p>
    </div>
  `,
})
export default class Example {
  currencies = ['EUR', 'JPY', 'KWD', 'TRY', 'USD']
  currency = signal('USD')
  value = signal<string | null>('1234.56')
  change = signal('none yet')

  nameOf(code: string) {
    return currencyNames.of(code)
  }

  summary() {
    return formatCurrencyInput(this.value(), { currency: this.currency(), locale: 'en-US' })
  }

  changed(next: string | null, details: { reason: string }) {
    this.value.set(next)
    this.change.set(details.reason)
  }
}
