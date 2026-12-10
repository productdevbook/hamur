<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    CurrencyInput as CurrencyInputPrimitive,
    type CurrencyInputSymbolProps,
  } from '@hamur/ui-svelte/currency-input'
  import { currencyInputSymbolClassName } from '../../styles/currency-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CurrencyInputSymbolProps & {
    class?: ClassValue
  } = $props()
</script>

<CurrencyInputPrimitive.Symbol
  bind:ref
  data-slot="currency-input-symbol"
  class={cn(currencyInputSymbolClassName, className)}
  {...restProps}
/>
