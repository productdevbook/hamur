import { CurrencyInput } from '@hamur/ui-solid/currency-input'
import { Field } from '@hamur/ui-solid/field'
import { play } from '../play'

export default function CurrencyInputExample() {
  return (
    <Field.Root name="price" class="field">
      <Field.Label>Price</Field.Label>
      <CurrencyInput.Root
        class="currency-input"
        currency="USD"
        locale="en-US"
        min="0"
        {...play('Root')}
      >
        <CurrencyInput.Input
          class="input currency-input-input"
          autoComplete="transaction-amount"
          {...play('Input')}
        />
      </CurrencyInput.Root>
      <Field.Description class="muted">In US dollars.</Field.Description>
    </Field.Root>
  )
}
