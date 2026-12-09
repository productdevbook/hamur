<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-svelte/date-range-picker'
  import type { DateRangePickerSeparatorProps } from '@hamur/ui-svelte/date-range-picker'
  import { dateRangePickerSeparatorClassName } from '../../styles/date-range-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: DateRangePickerSeparatorProps & {
    class?: ClassValue
  } = $props()
</script>

<DateRangePickerPrimitive.Separator
  bind:ref
  data-slot="date-range-picker-separator"
  class={cn(dateRangePickerSeparatorClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    –
  {/if}
</DateRangePickerPrimitive.Separator>
