<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { TimePicker as TimePickerPrimitive } from '@hamur/ui-svelte/time-picker'
  import type { TimePickerColumnLabelProps } from '@hamur/ui-svelte/time-picker'
  import { timePickerColumnLabelClassName } from '../../styles/time-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TimePickerColumnLabelProps & {
    class?: ClassValue
  } = $props()
</script>

<TimePickerPrimitive.ColumnLabel
  bind:ref
  data-slot="time-picker-column-label"
  class={cn(timePickerColumnLabelClassName, className)}
  {...restProps}
/>
