<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-svelte/month-range-picker'
  import type { MonthRangePickerSeparatorProps } from '@hamur/ui-svelte/month-range-picker'
  import { monthRangePickerSeparatorClassName } from '../../styles/month-range-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: MonthRangePickerSeparatorProps & {
    class?: ClassValue
  } = $props()
</script>

<MonthRangePickerPrimitive.Separator
  bind:ref
  data-slot="month-range-picker-separator"
  class={cn(monthRangePickerSeparatorClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    –
  {/if}
</MonthRangePickerPrimitive.Separator>
