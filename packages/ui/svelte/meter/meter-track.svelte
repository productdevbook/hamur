<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Meter as MeterPrimitive, type MeterTrackProps } from '@hamur/ui-svelte/meter'
  import { meterTrackClassName } from '../../styles/meter.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MeterTrackProps & { class?: ClassValue } = $props()
</script>

<MeterPrimitive.Track
  bind:ref
  data-slot="meter-track"
  class={cn(meterTrackClassName, className)}
  {...restProps}
/>
