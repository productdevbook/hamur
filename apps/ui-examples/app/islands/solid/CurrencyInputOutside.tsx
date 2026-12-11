import { CurrencyInput } from '@hamur/ui-solid/currency-input'
import { Field } from '@hamur/ui-solid/field'
import { play } from './_play'

export default function CurrencyInputOutsideExample() {
  return (
    <Field.Root name="amount" class="field">
      <Field.Label>Amount (EUR)</Field.Label>
      <CurrencyInput.Root
        class="currency-input currency-input-outside"
        currency="EUR"
        locale="de-DE"
        currencyPlacement="outside"
        defaultValue="1234.5"
        {...play('Root')}
      >
        <CurrencyInput.Symbol class="currency-input-symbol" {...play('Symbol')} />
        <CurrencyInput.Input class="input currency-input-input" {...play('Input')} />
      </CurrencyInput.Root>
    </Field.Root>
  )
}
