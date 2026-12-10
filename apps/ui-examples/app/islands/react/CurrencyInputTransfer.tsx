import * as React from 'react'
import { CurrencyInput } from '@hamur/ui-react/currency-input'
import { Field } from '@hamur/ui-react/field'
import { play } from './_play'

const currencies = ['EUR', 'JPY', 'KWD', 'TRY', 'USD']
const currencyNames = new Intl.DisplayNames('en-US', { type: 'currency' })

export default function CurrencyInputTransferExample() {
  const [currency, setCurrency] = React.useState('USD')
  const [value, setValue] = React.useState<string | null>('1234.56')
  const [change, setChange] = React.useState('none yet')
  return (
    <div className="stack">
      <label className="field">
        Currency
        <select
          className="input currency-input-currency"
          autoComplete="transaction-currency"
          value={currency}
          onChange={(event) => setCurrency(event.target.value)}
        >
          {currencies.map((code) => (
            <option key={code} value={code}>
              {currencyNames.of(code)}
            </option>
          ))}
        </select>
      </label>
      <Field.Root name="amount" className="field">
        <Field.Label>Amount</Field.Label>
        <CurrencyInput.Root
          className="currency-input"
          currency={currency}
          locale="en-US"
          min="0"
          value={value}
          {...play('Root', {
            onValueChange: (next: string | null, details: { reason: string }) => {
              setValue(next)
              setChange(details.reason)
            },
          })}
        >
          <CurrencyInput.Input
            className="input currency-input-input"
            autoComplete="transaction-amount"
            {...play('Input')}
          />
        </CurrencyInput.Root>
        <Field.Description className="muted">
          Each currency keeps its own number of decimals.
        </Field.Description>
      </Field.Root>
      <p className="muted currency-input-value">Value: {value ?? '(empty)'}</p>
      <p className="muted currency-input-change">Last change: {change}</p>
      <p className="muted currency-input-summary">
        You send: {CurrencyInput.format(value, { currency, locale: 'en-US' }) || 'nothing'}
      </p>
    </div>
  )
}
