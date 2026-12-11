import { CurrencyInput } from '@hamur/ui-react/currency-input'
import { Field } from '@hamur/ui-react/field'
import { play } from './_play'

export default function CurrencyInputOutsideExample() {
  return (
    <Field.Root name="amount" className="field">
      <Field.Label>Amount (EUR)</Field.Label>
      <CurrencyInput.Root
        className="currency-input currency-input-outside"
        currency="EUR"
        locale="de-DE"
        currencyPlacement="outside"
        defaultValue="1234.5"
        {...play('Root')}
      >
        <CurrencyInput.Symbol className="currency-input-symbol" {...play('Symbol')} />
        <CurrencyInput.Input className="input currency-input-input" {...play('Input')} />
      </CurrencyInput.Root>
    </Field.Root>
  )
}
