<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MeterGroup as MeterGroupPrimitive,
    type MeterGroupRootProps,
  } from '@hamur/ui-svelte/meter-group'
  import { meterGroupClassName } from '../../styles/meter-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MeterGroupRootProps & { class?: ClassValue } = $props()
</script>

<MeterGroupPrimitive.Root
  bind:ref
  data-slot="meter-group"
  class={cn(meterGroupClassName, className)}
  {...restProps}
/>
