<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { TimePicker as TimePickerPrimitive } from '@hamur/ui-svelte/time-picker'
  import type { TimePickerPositionerProps } from '@hamur/ui-svelte/time-picker'
  import { popoverContentPositionerClassName } from '../../styles/popover.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    align = 'start',
    sideOffset = 4,
    ...restProps
  }: TimePickerPositionerProps & {
    class?: ClassValue
  } = $props()
</script>

<TimePickerPrimitive.Positioner
  bind:ref
  data-slot="time-picker-positioner"
  {align}
  {sideOffset}
  class={cn(popoverContentPositionerClassName, className)}
  {...restProps}
/>
