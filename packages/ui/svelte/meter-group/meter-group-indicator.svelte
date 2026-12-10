<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MeterGroup as MeterGroupPrimitive,
    type MeterGroupIndicatorProps,
  } from '@hamur/ui-svelte/meter-group'
  import { meterGroupIndicatorClassName } from '../../styles/meter-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MeterGroupIndicatorProps & { class?: ClassValue } = $props()
</script>

<MeterGroupPrimitive.Indicator
  bind:ref
  data-slot="meter-group-indicator"
  class={cn(meterGroupIndicatorClassName, className)}
  {...restProps}
/>
