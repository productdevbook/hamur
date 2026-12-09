<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DateRangePicker as DateRangePickerPrimitive } from '@hamur/ui-svelte/date-range-picker'
  import type { DateRangePickerInputProps } from '@hamur/ui-svelte/date-range-picker'
  import { dateRangePickerInputClassName } from '../../styles/date-range-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import DateRangePickerSegment from './date-range-picker-segment.svelte'

  let {
    ref = $bindable(null),
    class: className,
    children: content,
    ...restProps
  }: DateRangePickerInputProps & {
    class?: ClassValue
  } = $props()
</script>

<DateRangePickerPrimitive.Input
  bind:ref
  data-slot="date-range-picker-input"
  class={cn(dateRangePickerInputClassName, className)}
  {...restProps}
>
  {#snippet children(data)}
    {#if content}
      {@render content(data)}
    {:else}
      {#each data.segments as segment (segment.index)}
        <DateRangePickerSegment {segment} />
      {/each}
    {/if}
  {/snippet}
</DateRangePickerPrimitive.Input>
