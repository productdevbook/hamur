<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MonthPicker as MonthPickerPrimitive } from '@hamur/ui-svelte/month-picker'
  import type { MonthPickerSegmentProps } from '@hamur/ui-svelte/month-picker'
  import { monthPickerSegmentClassName } from '../../styles/month-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MonthPickerSegmentProps & {
    class?: ClassValue
  } = $props()
</script>

<MonthPickerPrimitive.Segment
  bind:ref
  data-slot="month-picker-segment"
  class={cn(monthPickerSegmentClassName, className)}
  {...restProps}
/>
