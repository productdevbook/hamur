<script lang="ts">
  import {
    CurrencyInput,
    CurrencyInputInput,
    CurrencyInputSymbol,
  } from '../../../svelte/currency-input'

  let {
    label,
    currency,
    locale,
    defaultValue,
  }: {
    label: string
    currency: string
    locale: string
    defaultValue: string
  } = $props()
</script>

<CurrencyInput class="mt-7" {currency} {locale} currencyPlacement="outside" {defaultValue}>
  <CurrencyInputInput aria-label={label} />
  <CurrencyInputSymbol />
</CurrencyInput>
