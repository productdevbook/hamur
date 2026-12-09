<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-svelte/year-range-picker'
  import type { YearRangePickerSeparatorProps } from '@hamur/ui-svelte/year-range-picker'
  import { yearRangePickerSeparatorClassName } from '../../styles/year-range-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: YearRangePickerSeparatorProps & {
    class?: ClassValue
  } = $props()
</script>

<YearRangePickerPrimitive.Separator
  bind:ref
  data-slot="year-range-picker-separator"
  class={cn(yearRangePickerSeparatorClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    –
  {/if}
</YearRangePickerPrimitive.Separator>
