import {
  CurrencyInput,
  CurrencyInputInput,
  CurrencyInputSymbol,
} from '@/components/ui/currency-input'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'

export default function CurrencyInputDemo() {
  return (
    <Field className="w-64">
      <FieldLabel>Amount (USD)</FieldLabel>
      <CurrencyInput
        name="amount"
        currency="USD"
        locale="en-US"
        currencyPlacement="outside"
        defaultValue="1234.5"
        max="5000"
      >
        <CurrencyInputSymbol />
        <CurrencyInputInput autoComplete="transaction-amount" />
      </CurrencyInput>
      <FieldDescription>Up to $5,000.00</FieldDescription>
    </Field>
  )
}
