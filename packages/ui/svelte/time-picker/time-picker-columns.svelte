<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { TimePicker as TimePickerPrimitive } from '@hamur/ui-svelte/time-picker'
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

<TimePickerPrimitive.Columns
  bind:ref
  data-slot="time-picker-columns"
  class={cn(timePickerColumnsClassName, className)}
  {...restProps}
/>
