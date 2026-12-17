<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { TimePicker as TimePickerPrimitive } from '@hamur/ui-svelte/time-picker'
  import type { TimePickerSegmentProps } from '@hamur/ui-svelte/time-picker'
  import { datePickerSegmentClassName } from '../../styles/date-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TimePickerSegmentProps & {
    class?: ClassValue
  } = $props()
</script>

<TimePickerPrimitive.Segment
  bind:ref
  data-slot="time-picker-segment"
  class={cn(datePickerSegmentClassName, className)}
  {...restProps}
/>
