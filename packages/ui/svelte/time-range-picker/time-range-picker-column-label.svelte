<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-svelte/time-range-picker'
  import type { TimePickerColumnLabelProps } from '@hamur/ui-svelte/time-picker'
  import { timePickerColumnLabelClassName } from '../../styles/time-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TimePickerColumnLabelProps & {
    class?: ClassValue
  } = $props()
</script>

<TimeRangePickerPrimitive.ColumnLabel
  bind:ref
  data-slot="time-range-picker-column-label"
  class={cn(timePickerColumnLabelClassName, className)}
  {...restProps}
/>
