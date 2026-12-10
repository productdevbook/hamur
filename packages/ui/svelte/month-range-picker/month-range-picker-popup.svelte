<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-svelte/month-range-picker'
  import type { MonthPickerPopupProps } from '@hamur/ui-svelte/month-picker'
  import { popoverContentClassName } from '../../styles/popover.ts'
  import { monthPickerPopupClassName } from '../../styles/month-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MonthPickerPopupProps & {
    class?: ClassValue
  } = $props()
</script>

<MonthRangePickerPrimitive.Popup
  bind:ref
  data-slot="month-range-picker-popup"
  class={cn(popoverContentClassName, monthPickerPopupClassName, className)}
  {...restProps}
/>
