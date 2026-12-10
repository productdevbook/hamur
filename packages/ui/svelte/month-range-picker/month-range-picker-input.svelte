<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MonthRangePicker as MonthRangePickerPrimitive } from '@hamur/ui-svelte/month-range-picker'
  import type { MonthRangePickerInputProps } from '@hamur/ui-svelte/month-range-picker'
  import { monthRangePickerInputClassName } from '../../styles/month-range-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import MonthRangePickerSegment from './month-range-picker-segment.svelte'

  let {
    ref = $bindable(null),
    class: className,
    children: content,
    ...restProps
  }: MonthRangePickerInputProps & {
    class?: ClassValue
  } = $props()
</script>

<MonthRangePickerPrimitive.Input
  bind:ref
  data-slot="month-range-picker-input"
  class={cn(monthRangePickerInputClassName, className)}
  {...restProps}
>
  {#snippet children(data)}
    {#if content}
      {@render content(data)}
    {:else}
      {#each data.segments as segment (segment.index)}
        <MonthRangePickerSegment {segment} />
      {/each}
    {/if}
  {/snippet}
</MonthRangePickerPrimitive.Input>
