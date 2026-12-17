<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-svelte/time-range-picker'
  import type { TimePickerPopupProps } from '@hamur/ui-svelte/time-picker'
  import { popoverContentClassName } from '../../styles/popover.ts'
  import { timePickerPopupClassName } from '../../styles/time-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TimePickerPopupProps & {
    class?: ClassValue
  } = $props()
</script>

<TimeRangePickerPrimitive.Popup
  bind:ref
  data-slot="time-range-picker-popup"
  class={cn(popoverContentClassName, timePickerPopupClassName, className)}
  {...restProps}
/>
