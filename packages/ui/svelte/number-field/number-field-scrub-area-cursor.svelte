<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    NumberField as NumberFieldPrimitive,
    type NumberFieldScrubAreaCursorProps,
  } from '@hamur/ui-svelte/number-field'
  import { numberFieldScrubAreaCursorClassName } from '../../styles/number-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: NumberFieldScrubAreaCursorProps & { class?: ClassValue } = $props()
</script>

<NumberFieldPrimitive.ScrubAreaCursor
  bind:ref
  data-slot="number-field-scrub-area-cursor"
  class={cn(numberFieldScrubAreaCursorClassName, className)}
  {...restProps}
/>
