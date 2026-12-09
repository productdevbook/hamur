<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    NumberField as NumberFieldPrimitive,
    type NumberFieldGroupProps,
  } from '@hamur/ui-svelte/number-field'
  import { numberFieldGroupClassName } from '../../styles/number-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: NumberFieldGroupProps & { class?: ClassValue } = $props()
</script>

<NumberFieldPrimitive.Group
  bind:ref
  data-slot="number-field-group"
  class={cn(numberFieldGroupClassName, className)}
  {...restProps}
/>
