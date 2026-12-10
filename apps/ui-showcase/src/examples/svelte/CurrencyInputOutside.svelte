<script lang="ts">
  import { CurrencyInput } from '@hamur/ui-svelte/currency-input'
  import { Field } from '@hamur/ui-svelte/field'
  import { play } from '../play'
</script>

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
