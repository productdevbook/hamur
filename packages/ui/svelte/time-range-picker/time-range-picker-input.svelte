<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-svelte/time-range-picker'
  import type { DateRangePickerInputProps } from '@hamur/ui-svelte/date-range-picker'
  import { dateRangePickerInputClassName } from '../../styles/date-range-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import TimeRangePickerSegment from './time-range-picker-segment.svelte'

  let {
    ref = $bindable(null),
    class: className,
    children: content,
    ...restProps
  }: DateRangePickerInputProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TimeRangePickerPrimitive.Input
  bind:ref
  data-slot="time-range-picker-input"
  class={cn(dateRangePickerInputClassName, className)}
  {...restProps}
>
  {#snippet children(data)}
    {#if content}
      {@render content(data)}
    {:else}
      {#each data.segments as segment (segment.index)}
        <TimeRangePickerSegment {segment} />
      {/each}
    {/if}
  {/snippet}
</TimeRangePickerPrimitive.Input>
