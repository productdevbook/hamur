<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MeterGroup as MeterGroupPrimitive,
    type MeterGroupLabelProps,
  } from '@hamur/ui-svelte/meter-group'
  import { meterGroupLabelClassName } from '../../styles/meter-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MeterGroupLabelProps & { class?: ClassValue } = $props()
</script>

<MeterGroupPrimitive.Label
  bind:ref
  data-slot="meter-group-label"
  class={cn(meterGroupLabelClassName, className)}
  {...restProps}
/>
