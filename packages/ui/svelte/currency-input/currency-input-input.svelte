<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    CurrencyInput as CurrencyInputPrimitive,
    type CurrencyInputInputProps,
  } from '@hamur/ui-svelte/currency-input'
  import { currencyInputInputClassName } from '../../styles/currency-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CurrencyInputInputProps & {
    ref?: HTMLElementTagNameMap['input'] | null
    class?: ClassValue
  } = $props()
</script>

<CurrencyInputPrimitive.Input
  bind:ref
  data-slot="currency-input-input"
  class={cn(currencyInputInputClassName, className)}
  {...restProps}
/>
