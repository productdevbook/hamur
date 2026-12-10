<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DatePicker as DatePickerPrimitive } from '@hamur/ui-svelte/date-picker'
  import type { DatePickerControlProps } from '@hamur/ui-svelte/date-picker'
  import { datePickerControlClassName } from '../../styles/date-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DatePickerControlProps & {
    class?: ClassValue
  } = $props()
</script>

<DatePickerPrimitive.Control
  bind:ref
  data-slot="date-picker-control"
  class={cn(datePickerControlClassName, className)}
  {...restProps}
/>
