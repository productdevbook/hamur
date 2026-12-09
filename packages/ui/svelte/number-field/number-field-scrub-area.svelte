<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    NumberField as NumberFieldPrimitive,
    type NumberFieldScrubAreaProps,
  } from '@hamur/ui-svelte/number-field'
  import { numberFieldScrubAreaClassName } from '../../styles/number-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: NumberFieldScrubAreaProps & { class?: ClassValue } = $props()
</script>

<NumberFieldPrimitive.ScrubArea
  bind:ref
  data-slot="number-field-scrub-area"
  class={cn(numberFieldScrubAreaClassName, className)}
  {...restProps}
/>
