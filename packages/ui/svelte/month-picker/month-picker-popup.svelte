<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MonthPicker as MonthPickerPrimitive } from '@hamur/ui-svelte/month-picker'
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

<MonthPickerPrimitive.Popup
  bind:ref
  data-slot="month-picker-popup"
  class={cn(popoverContentClassName, monthPickerPopupClassName, className)}
  {...restProps}
/>
