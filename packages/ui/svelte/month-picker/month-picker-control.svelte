<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MonthPicker as MonthPickerPrimitive } from '@hamur/ui-svelte/month-picker'
  import type { MonthPickerControlProps } from '@hamur/ui-svelte/month-picker'
  import { monthPickerControlClassName } from '../../styles/month-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MonthPickerControlProps & {
    class?: ClassValue
  } = $props()
</script>

<MonthPickerPrimitive.Control
  bind:ref
  data-slot="month-picker-control"
  class={cn(monthPickerControlClassName, className)}
  {...restProps}
/>
