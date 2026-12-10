<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-svelte/date-range-picker'
  import type { DatePickerPopupProps } from '@hamur/ui-svelte/date-picker'
  import { popoverContentClassName } from '../../styles/popover.ts'
  import { datePickerPopupClassName } from '../../styles/date-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DatePickerPopupProps & {
    class?: ClassValue
  } = $props()
</script>

<DateRangePickerPrimitive.Popup
  bind:ref
  data-slot="date-range-picker-popup"
  class={cn(popoverContentClassName, datePickerPopupClassName, className)}
  {...restProps}
/>
