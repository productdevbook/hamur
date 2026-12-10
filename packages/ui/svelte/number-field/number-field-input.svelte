<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    NumberField as NumberFieldPrimitive,
    type NumberFieldInputProps,
  } from '@hamur/ui-svelte/number-field'
  import { numberFieldInputClassName } from '../../styles/number-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: NumberFieldInputProps & { class?: ClassValue } = $props()
</script>

<NumberFieldPrimitive.Input
  bind:ref
  data-slot="number-field-input"
  class={cn(numberFieldInputClassName, className)}
  {...restProps}
/>
