<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MonthPicker as MonthPickerPrimitive } from '@hamur/ui-svelte/month-picker'
  import type { MonthPickerPositionerProps } from '@hamur/ui-svelte/month-picker'
  import { popoverContentPositionerClassName } from '../../styles/popover.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    align = 'start',
    sideOffset = 4,
    ...restProps
  }: MonthPickerPositionerProps & {
    class?: ClassValue
  } = $props()
</script>

<MonthPickerPrimitive.Positioner
  bind:ref
  data-slot="month-picker-positioner"
  {align}
  {sideOffset}
  class={cn(popoverContentPositionerClassName, className)}
  {...restProps}
/>
