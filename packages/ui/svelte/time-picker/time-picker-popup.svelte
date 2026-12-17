<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { TimePicker as TimePickerPrimitive } from '@hamur/ui-svelte/time-picker'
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

<TimePickerPrimitive.Popup
  bind:ref
  data-slot="time-picker-popup"
  class={cn(popoverContentClassName, timePickerPopupClassName, className)}
  {...restProps}
/>
