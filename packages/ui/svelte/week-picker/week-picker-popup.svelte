<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    WeekPicker as WeekPickerPrimitive,
    type WeekPickerPopupProps,
  } from '@hamur/ui-svelte/week-picker'
  import { cn } from '../../styles/utils.ts'
  import { popoverContentClassName } from '../../styles/popover.ts'
  import { weekPickerPopupClassName } from '../../styles/week-picker.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: WeekPickerPopupProps & {
    class?: ClassValue
  } = $props()
</script>

<WeekPickerPrimitive.Popup
  bind:ref
  data-slot="week-picker-popup"
  class={cn(popoverContentClassName, weekPickerPopupClassName, className)}
  {...restProps}
/>
