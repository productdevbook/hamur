<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    CurrencyInput as CurrencyInputPrimitive,
    type CurrencyInputRootProps,
  } from '@hamur/ui-svelte/currency-input'
  import { currencyInputClassName } from '../../styles/currency-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CurrencyInputRootProps & {
    class?: ClassValue
  } = $props()
</script>

<CurrencyInputPrimitive.Root
  bind:ref
  data-slot="currency-input"
  class={cn(currencyInputClassName, className)}
  {...restProps}
/>
