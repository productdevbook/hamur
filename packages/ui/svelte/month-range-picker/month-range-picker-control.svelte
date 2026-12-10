<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-svelte/month-range-picker'
  import type { MonthRangePickerControlProps } from '@hamur/ui-svelte/month-range-picker'
  import { monthPickerControlClassName } from '../../styles/month-picker.ts'
  import { monthRangePickerControlClassName } from '../../styles/month-range-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MonthRangePickerControlProps & {
    class?: ClassValue
  } = $props()
</script>

<MonthRangePickerPrimitive.Control
  bind:ref
  data-slot="month-range-picker-control"
  class={cn(monthPickerControlClassName, monthRangePickerControlClassName, className)}
  {...restProps}
/>
