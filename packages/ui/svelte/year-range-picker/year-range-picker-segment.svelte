<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-svelte/year-range-picker'
  import type { YearRangePickerSegmentProps } from '@hamur/ui-svelte/year-range-picker'
  import { yearPickerSegmentClassName } from '../../styles/year-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: YearRangePickerSegmentProps & {
    class?: ClassValue
  } = $props()
</script>

<YearRangePickerPrimitive.Segment
  bind:ref
  data-slot="year-range-picker-segment"
  class={cn(yearPickerSegmentClassName, className)}
  {...restProps}
/>
