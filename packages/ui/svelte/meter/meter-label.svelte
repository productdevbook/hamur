<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Meter as MeterPrimitive, type MeterLabelProps } from '@hamur/ui-svelte/meter'
  import { meterLabelClassName } from '../../styles/meter.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MeterLabelProps & { class?: ClassValue } = $props()
</script>

<MeterPrimitive.Label
  bind:ref
  data-slot="meter-label"
  class={cn(meterLabelClassName, className)}
  {...restProps}
/>
