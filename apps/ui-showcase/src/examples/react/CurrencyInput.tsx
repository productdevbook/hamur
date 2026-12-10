import { CurrencyInput } from '@hamur/ui-react/currency-input'
import { Field } from '@hamur/ui-react/field'
import { play } from '../play'

export default function CurrencyInputExample() {
  return (
    <Field.Root name="price" className="field">
      <Field.Label>Price</Field.Label>
      <CurrencyInput.Root
        className="currency-input"
        currency="USD"
        locale="en-US"
        min="0"
        {...play('Root')}
      >
        <CurrencyInput.Input
          className="input currency-input-input"
          autoComplete="transaction-amount"
          {...play('Input')}
        />
      </CurrencyInput.Root>
      <Field.Description className="muted">In US dollars.</Field.Description>
    </Field.Root>
  )
}
