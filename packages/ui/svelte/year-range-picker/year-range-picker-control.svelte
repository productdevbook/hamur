<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-svelte/year-range-picker'
  import type { YearRangePickerControlProps } from '@hamur/ui-svelte/year-range-picker'
  import { yearPickerControlClassName } from '../../styles/year-picker.ts'
  import { yearRangePickerControlClassName } from '../../styles/year-range-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: YearRangePickerControlProps & {
    class?: ClassValue
  } = $props()
</script>

<YearRangePickerPrimitive.Control
  bind:ref
  data-slot="year-range-picker-control"
  class={cn(yearPickerControlClassName, yearRangePickerControlClassName, className)}
  {...restProps}
/>
