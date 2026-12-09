<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    NumberField as NumberFieldPrimitive,
    type NumberFieldRootProps,
  } from '@hamur/ui-svelte/number-field'
  import { numberFieldClassName } from '../../styles/number-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: NumberFieldRootProps & { class?: ClassValue } = $props()
</script>

<NumberFieldPrimitive.Root
  bind:ref
  data-slot="number-field"
  class={cn(numberFieldClassName, className)}
  {...restProps}
/>
