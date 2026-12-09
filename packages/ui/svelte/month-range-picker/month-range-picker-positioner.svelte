<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-svelte/month-range-picker'
  import type { MonthPickerPositionerProps } from '@hamur/ui-svelte/month-picker'
  import { popoverContentPositionerClassName } from '../../styles/popover.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    align = 'start',
    sideOffset = 4,
    ...restProps
  }: MonthPickerPositionerProps & {
    class?: ClassValue
  } = $props()
</script>

<MonthRangePickerPrimitive.Positioner
  bind:ref
  data-slot="month-range-picker-positioner"
  {align}
  {sideOffset}
  class={cn(popoverContentPositionerClassName, className)}
  {...restProps}
/>
