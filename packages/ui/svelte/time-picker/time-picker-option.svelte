<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { TimePicker as TimePickerPrimitive } from '@hamur/ui-svelte/time-picker'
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

<TimePickerPrimitive.Option
  bind:ref
  data-slot="time-picker-option"
  class={cn(timePickerOptionClassName, className)}
  {...restProps}
/>
