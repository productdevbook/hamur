<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    WeekPicker as WeekPickerPrimitive,
    type WeekPickerValueProps,
  } from '@hamur/ui-svelte/week-picker'
  import { weekPickerValueClassName } from '../../styles/week-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: WeekPickerValueProps & {
    class?: ClassValue
  } = $props()
</script>

<WeekPickerPrimitive.Value
  bind:ref
  data-slot="week-picker-value"
  class={cn(weekPickerValueClassName, className)}
  {...restProps}
/>
