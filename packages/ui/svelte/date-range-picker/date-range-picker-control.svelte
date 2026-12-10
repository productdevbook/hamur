<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-svelte/date-range-picker'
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

<DateRangePickerPrimitive.Control
  bind:ref
  data-slot="date-range-picker-control"
  class={cn(datePickerControlClassName, dateRangePickerControlClassName, className)}
  {...restProps}
/>
