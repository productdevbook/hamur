import { CurrencyInput } from '@hamur/ui-solid/currency-input'
import { Field } from '@hamur/ui-solid/field'
import { play } from '../play'

export default function CurrencyInputAccountingExample() {
  return (
    <Field.Root name="balance" class="field">
      <Field.Label>Balance</Field.Label>
      <CurrencyInput.Root
        class="currency-input"
        currency="USD"
        locale="en-US"
        format={{ currencySign: 'accounting' }}
        defaultValue="-1234.5"
        {...play('Root')}
      >
        <CurrencyInput.Input class="input currency-input-input" {...play('Input')} />
      </CurrencyInput.Root>
      <Field.Description class="muted">
        Negative amounts are shown in parentheses; type - or ( to change the sign.
      </Field.Description>
    </Field.Root>
  )
}
