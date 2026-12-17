<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-svelte/time-range-picker'
  import type { TimePickerOptionProps } from '@hamur/ui-svelte/time-picker'
  import { timePickerOptionClassName } from '../../styles/time-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TimePickerOptionProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TimeRangePickerPrimitive.Option
  bind:ref
  data-slot="time-range-picker-option"
  class={cn(timePickerOptionClassName, className)}
  {...restProps}
/>
