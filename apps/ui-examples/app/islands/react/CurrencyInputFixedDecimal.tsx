import { CurrencyInput } from '@hamur/ui-react/currency-input'
import { Field } from '@hamur/ui-react/field'
import { play } from './_play'

export default function CurrencyInputFixedDecimalExample() {
  return (
    <Field.Root name="tip" className="field">
      <Field.Label>Tip</Field.Label>
      <CurrencyInput.Root
        className="currency-input"
        currency="USD"
        locale="en-US"
        min="0"
        fixedDecimalEntry
        {...play('Root')}
      >
        <CurrencyInput.Input className="input currency-input-input" {...play('Input')} />
      </CurrencyInput.Root>
      <Field.Description className="muted">Type the cents too: 1025 is $10.25.</Field.Description>
    </Field.Root>
  )
}
