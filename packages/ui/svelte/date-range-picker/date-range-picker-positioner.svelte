<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-svelte/date-range-picker'
  import type { DatePickerPositionerProps } from '@hamur/ui-svelte/date-picker'
  import { popoverContentPositionerClassName } from '../../styles/popover.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    align = 'start',
    sideOffset = 4,
    ...restProps
  }: DatePickerPositionerProps & {
    class?: ClassValue
  } = $props()
</script>

<DateRangePickerPrimitive.Positioner
  bind:ref
  data-slot="date-range-picker-positioner"
  {align}
  {sideOffset}
  class={cn(popoverContentPositionerClassName, className)}
  {...restProps}
/>
