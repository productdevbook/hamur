import { createSignal } from 'solid-js'
import { CurrencyInput } from '@hamur/ui-solid/currency-input'
import { Field } from '@hamur/ui-solid/field'
import { play } from './_play'

const currencies = ['EUR', 'JPY', 'KWD', 'TRY', 'USD']
const currencyNames = new Intl.DisplayNames('en-US', { type: 'currency' })

export default function CurrencyInputTransferExample() {
  const [currency, setCurrency] = createSignal('USD')
  const [value, setValue] = createSignal<string | null>('1234.56')
  const [change, setChange] = createSignal('none yet')
  return (
    <div class="stack">
      <label class="field">
        Currency
        <select
          class="input currency-input-currency"
          autocomplete="transaction-currency"
          value={currency()}
          onChange={(event) => setCurrency(event.currentTarget.value)}
        >
          {currencies.map((code) => (
            <option value={code}>{currencyNames.of(code)}</option>
          ))}
        </select>
      </label>
      <Field.Root name="amount" class="field">
        <Field.Label>Amount</Field.Label>
        <CurrencyInput.Root
          class="currency-input"
          currency={currency()}
          locale="en-US"
          min="0"
          value={value()}
          {...play('Root', {
            onValueChange: (next: string | null, details: { reason: string }) => {
              setValue(next)
              setChange(details.reason)
            },
          })}
        >
          <CurrencyInput.Input
            class="input currency-input-input"
            autoComplete="transaction-amount"
            {...play('Input')}
          />
        </CurrencyInput.Root>
        <Field.Description class="muted">
          Each currency keeps its own number of decimals.
        </Field.Description>
      </Field.Root>
      <p class="muted currency-input-value">Value: {value() ?? '(empty)'}</p>
      <p class="muted currency-input-change">Last change: {change()}</p>
      <p class="muted currency-input-summary">
        You send:{' '}
        {CurrencyInput.format(value(), { currency: currency(), locale: 'en-US' }) || 'nothing'}
      </p>
    </div>
  )
}
