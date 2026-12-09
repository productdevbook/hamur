<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Meter as MeterPrimitive, type MeterValueProps } from '@hamur/ui-svelte/meter'
  import { meterValueClassName } from '../../styles/meter.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MeterValueProps & { class?: ClassValue } = $props()
</script>

<MeterPrimitive.Value
  bind:ref
  data-slot="meter-value"
  class={cn(meterValueClassName, className)}
  {...restProps}
/>
