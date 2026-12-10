import { Component, signal } from '@angular/core'
import { CurrencyInput } from '@hamur/ui-angular/currency-input'
import { Field } from '@hamur/ui-angular/field'

@Component({
  selector: 'currency-input-locale-example',
  imports: [CurrencyInput, Field],
  template: `
    <div class="stack">
      <label class="field">
        Locale
        <select
          class="input currency-input-locale"
          (change)="locale.set($any($event.target).value)"
        >
          @for (entry of locales; track entry[0]) {
            <option [value]="entry[0]" [attr.selected]="entry[0] === locale() ? '' : null">
              {{ entry[1] }}
            </option>
          }
        </select>
      </label>
      <div hamurFieldRoot name="budget" class="field">
        <label hamurFieldLabel>Budget</label>
        <div
          hamurCurrencyInputRoot
          class="currency-input"
          currency="EUR"
          [locale]="locale()"
          defaultValue="1234567.89"
        >
          <input hamurCurrencyInputInput class="input currency-input-input" />
        </div>
        <p hamurFieldDescription class="muted">In euros; type . or , for the decimals.</p>
      </div>
    </div>
  `,
})
export default class Example {
  locales = [
    ['en-US', 'English (United States)'],
    ['de-DE', 'German (Germany)'],
    ['fr-FR', 'French (France)'],
    ['en-IN', 'English (India)'],
    ['ar-EG', 'Arabic (Egypt)'],
  ]
  locale = signal('en-US')
}
