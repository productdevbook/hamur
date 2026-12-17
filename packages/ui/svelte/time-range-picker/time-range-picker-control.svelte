<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-svelte/time-range-picker'
  import type { DateRangePickerControlProps } from '@hamur/ui-svelte/date-range-picker'
  import { datePickerControlClassName } from '../../styles/date-picker.ts'
  import { dateRangePickerControlClassName } from '../../styles/date-range-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DateRangePickerControlProps & {
    class?: ClassValue
  } = $props()
</script>

<TimeRangePickerPrimitive.Control
  bind:ref
  data-slot="time-range-picker-control"
  class={cn(datePickerControlClassName, dateRangePickerControlClassName, className)}
  {...restProps}
/>
