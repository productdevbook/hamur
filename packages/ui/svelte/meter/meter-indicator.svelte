<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Meter as MeterPrimitive, type MeterIndicatorProps } from '@hamur/ui-svelte/meter'
  import { meterIndicatorClassName } from '../../styles/meter.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MeterIndicatorProps & { class?: ClassValue } = $props()
</script>

<MeterPrimitive.Indicator
  bind:ref
  data-slot="meter-indicator"
  class={cn(meterIndicatorClassName, className)}
  {...restProps}
/>
