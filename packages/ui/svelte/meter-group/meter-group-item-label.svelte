<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MeterGroup as MeterGroupPrimitive } from '@hamur/ui-svelte/meter-group'
  import type { MeterLabelProps } from '@hamur/ui-svelte/meter'
  import { meterGroupItemLabelClassName } from '../../styles/meter-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MeterLabelProps & { class?: ClassValue } = $props()
</script>

<MeterGroupPrimitive.ItemLabel
  bind:ref
  data-slot="meter-group-item-label"
  class={cn(meterGroupItemLabelClassName, className)}
  {...restProps}
/>
