import { CurrencyInput } from '@hamur/ui-solid/currency-input'
import { Field } from '@hamur/ui-solid/field'
import { play } from '../play'

export default function CurrencyInputFixedDecimalExample() {
  return (
    <Field.Root name="tip" class="field">
      <Field.Label>Tip</Field.Label>
      <CurrencyInput.Root
        class="currency-input"
        currency="USD"
        locale="en-US"
        min="0"
        fixedDecimalEntry
        {...play('Root')}
      >
        <CurrencyInput.Input class="input currency-input-input" {...play('Input')} />
      </CurrencyInput.Root>
      <Field.Description class="muted">Type the cents too: 1025 is $10.25.</Field.Description>
    </Field.Root>
  )
}
