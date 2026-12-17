<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { TimePicker as TimePickerPrimitive } from '@hamur/ui-svelte/time-picker'
  import type { TimePickerControlProps } from '@hamur/ui-svelte/time-picker'
  import { datePickerControlClassName } from '../../styles/date-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TimePickerControlProps & {
    class?: ClassValue
  } = $props()
</script>

<TimePickerPrimitive.Control
  bind:ref
  data-slot="time-picker-control"
  class={cn(datePickerControlClassName, className)}
  {...restProps}
/>
