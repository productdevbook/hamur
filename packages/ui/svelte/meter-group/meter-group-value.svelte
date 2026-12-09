<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MeterGroup as MeterGroupPrimitive,
    type MeterGroupValueProps,
  } from '@hamur/ui-svelte/meter-group'
  import { meterGroupValueClassName } from '../../styles/meter-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MeterGroupValueProps & { class?: ClassValue } = $props()
</script>

<MeterGroupPrimitive.Value
  bind:ref
  data-slot="meter-group-value"
  class={cn(meterGroupValueClassName, className)}
  {...restProps}
/>
