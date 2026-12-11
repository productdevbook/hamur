import { CurrencyInput } from '@hamur/ui-react/currency-input'
import { Field } from '@hamur/ui-react/field'
import { play } from './_play'

export default function CurrencyInputValidationExample() {
  return (
    <Field.Root name="transfer" className="field" validationMode="onBlur">
      <Field.Label>Transfer</Field.Label>
      <CurrencyInput.Root
        className="currency-input"
        currency="USD"
        locale="en-US"
        min="10"
        max="5000"
        {...play('Root')}
      >
        <CurrencyInput.Input
          className="input currency-input-input"
          autoComplete="transaction-amount"
          {...play('Input')}
        />
      </CurrencyInput.Root>
      <Field.Description className="muted">From $10.00 to $5,000.00.</Field.Description>
      <Field.Error className="error" match="rangeUnderflow">
        The smallest transfer is $10.00.
      </Field.Error>
      <Field.Error className="error" match="rangeOverflow">
        The largest transfer is $5,000.00.
      </Field.Error>
    </Field.Root>
  )
}
