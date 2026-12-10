<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MeterGroup as MeterGroupPrimitive } from '@hamur/ui-svelte/meter-group'
  import type { MeterValueProps } from '@hamur/ui-svelte/meter'
  import { meterGroupItemValueClassName } from '../../styles/meter-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MeterValueProps & { class?: ClassValue } = $props()
</script>

<MeterGroupPrimitive.ItemValue
  bind:ref
  data-slot="meter-group-item-value"
  class={cn(meterGroupItemValueClassName, className)}
  {...restProps}
/>
