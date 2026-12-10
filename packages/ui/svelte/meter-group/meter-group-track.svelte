<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MeterGroup as MeterGroupPrimitive,
    type MeterGroupTrackProps,
  } from '@hamur/ui-svelte/meter-group'
  import { meterGroupTrackClassName } from '../../styles/meter-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MeterGroupTrackProps & { class?: ClassValue } = $props()
</script>

<MeterGroupPrimitive.Track
  bind:ref
  data-slot="meter-group-track"
  class={cn(meterGroupTrackClassName, className)}
  {...restProps}
/>
