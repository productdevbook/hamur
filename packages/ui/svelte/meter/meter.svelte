<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Meter as MeterPrimitive, type MeterRootProps } from '@hamur/ui-svelte/meter'
  import { meterClassName } from '../../styles/meter.ts'
  import { cn } from '../../styles/utils.ts'
  import MeterIndicator from './meter-indicator.svelte'
  import MeterTrack from './meter-track.svelte'

  // The root renders its children (a label, a value) and then the track and indicator, as in
  // base-vega's Progress.
  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: MeterRootProps & { class?: ClassValue } = $props()
</script>

<MeterPrimitive.Root
  bind:ref
  data-slot="meter"
  class={cn(meterClassName, className)}
  {...restProps}
>
  {@render children?.()}
  <MeterTrack>
    <MeterIndicator />
  </MeterTrack>
</MeterPrimitive.Root>
