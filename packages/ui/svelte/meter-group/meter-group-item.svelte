<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MeterGroup as MeterGroupPrimitive,
    type MeterGroupItemProps,
  } from '@hamur/ui-svelte/meter-group'
  import { meterGroupItemClassName } from '../../styles/meter-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MeterGroupItemProps & { class?: ClassValue } = $props()
</script>

<MeterGroupPrimitive.Item
  bind:ref
  data-slot="meter-group-item"
  class={cn(meterGroupItemClassName, className)}
  {...restProps}
/>
