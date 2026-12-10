import * as React from 'react'
import { CurrencyInput } from '@hamur/ui-react/currency-input'
import { Field } from '@hamur/ui-react/field'
import { play } from '../play'

const locales = [
  ['en-US', 'English (United States)'],
  ['de-DE', 'German (Germany)'],
  ['fr-FR', 'French (France)'],
  ['en-IN', 'English (India)'],
  ['ar-EG', 'Arabic (Egypt)'],
]

export default function CurrencyInputLocaleExample() {
  const [locale, setLocale] = React.useState('en-US')
  return (
    <div className="stack">
      <label className="field">
        Locale
        <select
          className="input currency-input-locale"
          value={locale}
          onChange={(event) => setLocale(event.target.value)}
        >
          {locales.map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <Field.Root name="budget" className="field">
        <Field.Label>Budget</Field.Label>
        <CurrencyInput.Root
          className="currency-input"
          currency="EUR"
          locale={locale}
          defaultValue="1234567.89"
          {...play('Root')}
        >
          <CurrencyInput.Input className="input currency-input-input" {...play('Input')} />
        </CurrencyInput.Root>
        <Field.Description className="muted">
          In euros; type . or , for the decimals.
        </Field.Description>
      </Field.Root>
    </div>
  )
}
