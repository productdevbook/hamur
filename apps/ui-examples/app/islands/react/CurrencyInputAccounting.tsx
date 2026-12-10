import { CurrencyInput } from '@hamur/ui-react/currency-input'
import { Field } from '@hamur/ui-react/field'
import { play } from './_play'

export default function CurrencyInputAccountingExample() {
  return (
    <Field.Root name="balance" className="field">
      <Field.Label>Balance</Field.Label>
      <CurrencyInput.Root
        className="currency-input"
        currency="USD"
        locale="en-US"
        format={{ currencySign: 'accounting' }}
        defaultValue="-1234.5"
        {...play('Root')}
      >
        <CurrencyInput.Input className="input currency-input-input" {...play('Input')} />
      </CurrencyInput.Root>
      <Field.Description className="muted">
        Negative amounts are shown in parentheses; type - or ( to change the sign.
      </Field.Description>
    </Field.Root>
  )
}
