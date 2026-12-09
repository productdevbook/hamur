<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-svelte/year-range-picker'
  import type { YearPickerPopupProps } from '@hamur/ui-svelte/year-picker'
  import { popoverContentClassName } from '../../styles/popover.ts'
  import { yearPickerPopupClassName } from '../../styles/year-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: YearPickerPopupProps & {
    class?: ClassValue
  } = $props()
</script>

<YearRangePickerPrimitive.Popup
  bind:ref
  data-slot="year-range-picker-popup"
  class={cn(popoverContentClassName, yearPickerPopupClassName, className)}
  {...restProps}
/>
