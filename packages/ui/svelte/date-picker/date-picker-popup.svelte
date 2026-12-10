<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DatePicker as DatePickerPrimitive } from '@hamur/ui-svelte/date-picker'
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

<DatePickerPrimitive.Popup
  bind:ref
  data-slot="date-picker-popup"
  class={cn(popoverContentClassName, datePickerPopupClassName, className)}
  {...restProps}
/>
