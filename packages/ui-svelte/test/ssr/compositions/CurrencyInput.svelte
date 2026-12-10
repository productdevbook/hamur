<script lang="ts">
  import { Field } from '../../../src/field'
  import { CurrencyInput } from '../../../src/currency-input'
</script>

<Field.Root>
  <Field.Label>Price</Field.Label>
  <CurrencyInput.Root name="price" currency="USD" locale="en-US" min="0" defaultValue="1234.5">
    <CurrencyInput.Input />
  </CurrencyInput.Root>
  <Field.Description>In US dollars</Field.Description>
</Field.Root>
<CurrencyInput.Root name="amount" currency="USD" locale="en-US" currencyPlacement="outside">
  <CurrencyInput.Symbol />
  <CurrencyInput.Input aria-label="Amount" />
</CurrencyInput.Root>
<p>after</p>
