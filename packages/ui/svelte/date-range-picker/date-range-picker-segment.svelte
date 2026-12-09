<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-svelte/date-range-picker'
  import type { DateRangePickerSegmentProps } from '@hamur/ui-svelte/date-range-picker'
  import { datePickerSegmentClassName } from '../../styles/date-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DateRangePickerSegmentProps & {
    class?: ClassValue
  } = $props()
</script>

<DateRangePickerPrimitive.Segment
  bind:ref
  data-slot="date-range-picker-segment"
  class={cn(datePickerSegmentClassName, className)}
  {...restProps}
/>
