<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-svelte/month-range-picker'
  import type { MonthRangePickerSegmentProps } from '@hamur/ui-svelte/month-range-picker'
  import { monthPickerSegmentClassName } from '../../styles/month-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MonthRangePickerSegmentProps & {
    class?: ClassValue
  } = $props()
</script>

<MonthRangePickerPrimitive.Segment
  bind:ref
  data-slot="month-range-picker-segment"
  class={cn(monthPickerSegmentClassName, className)}
  {...restProps}
/>
