<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    WeekPicker as WeekPickerPrimitive,
    type WeekPickerPositionerProps,
  } from '@hamur/ui-svelte/week-picker'
  import { popoverContentPositionerClassName } from '../../styles/popover.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    align = 'start',
    sideOffset = 4,
    ...restProps
  }: WeekPickerPositionerProps & {
    class?: ClassValue
  } = $props()
</script>

<WeekPickerPrimitive.Positioner
  bind:ref
  data-slot="week-picker-positioner"
  {align}
  {sideOffset}
  class={cn(popoverContentPositionerClassName, className)}
  {...restProps}
/>
