<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { YearRangePicker as YearRangePickerPrimitive } from '@hamur/ui-svelte/year-range-picker'
  import type { YearRangePickerInputProps } from '@hamur/ui-svelte/year-range-picker'
  import { yearRangePickerInputClassName } from '../../styles/year-range-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import YearRangePickerSegment from './year-range-picker-segment.svelte'

  let {
    ref = $bindable(null),
    class: className,
    children: content,
    ...restProps
  }: YearRangePickerInputProps & {
    class?: ClassValue
  } = $props()
</script>

<YearRangePickerPrimitive.Input
  bind:ref
  data-slot="year-range-picker-input"
  class={cn(yearRangePickerInputClassName, className)}
  {...restProps}
>
  {#snippet children(data)}
    {#if content}
      {@render content(data)}
    {:else}
      {#each data.segments as segment (segment.index)}
        <YearRangePickerSegment {segment} />
      {/each}
    {/if}
  {/snippet}
</YearRangePickerPrimitive.Input>
