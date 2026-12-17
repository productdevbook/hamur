<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-svelte/time-range-picker'
  import type { TimePickerColumnsProps } from '@hamur/ui-svelte/time-picker'
  import { timePickerColumnsClassName } from '../../styles/time-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TimePickerColumnsProps & {
    class?: ClassValue
  } = $props()
</script>

<TimeRangePickerPrimitive.Columns
  bind:ref
  data-slot="time-range-picker-columns"
  class={cn(timePickerColumnsClassName, className)}
  {...restProps}
/>
