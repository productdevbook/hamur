<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DatePicker as DatePickerPrimitive } from '@hamur/ui-svelte/date-picker'
  import type { DatePickerSegmentProps } from '@hamur/ui-svelte/date-picker'
  import { datePickerSegmentClassName } from '../../styles/date-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DatePickerSegmentProps & {
    class?: ClassValue
  } = $props()
</script>

<DatePickerPrimitive.Segment
  bind:ref
  data-slot="date-picker-segment"
  class={cn(datePickerSegmentClassName, className)}
  {...restProps}
/>
