import { createSignal } from 'solid-js'
import { CurrencyInput } from '@hamur/ui-solid/currency-input'
import { Field } from '@hamur/ui-solid/field'
import { play } from '../play'

const locales = [
  ['en-US', 'English (United States)'],
  ['de-DE', 'German (Germany)'],
  ['fr-FR', 'French (France)'],
  ['en-IN', 'English (India)'],
  ['ar-EG', 'Arabic (Egypt)'],
]

export default function CurrencyInputLocaleExample() {
  const [locale, setLocale] = createSignal('en-US')
  return (
    <div class="stack">
      <label class="field">
        Locale
        <select
          class="input currency-input-locale"
          value={locale()}
          onChange={(event) => setLocale(event.currentTarget.value)}
        >
          {locales.map(([code, name]) => (
            <option value={code}>{name}</option>
          ))}
        </select>
      </label>
      <Field.Root name="budget" class="field">
        <Field.Label>Budget</Field.Label>
        <CurrencyInput.Root
          class="currency-input"
          currency="EUR"
          locale={locale()}
          defaultValue="1234567.89"
          {...play('Root')}
        >
          <CurrencyInput.Input class="input currency-input-input" {...play('Input')} />
        </CurrencyInput.Root>
        <Field.Description class="muted">In euros; type . or , for the decimals.</Field.Description>
      </Field.Root>
    </div>
  )
}
