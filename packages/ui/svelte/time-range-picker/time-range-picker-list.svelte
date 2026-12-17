<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-svelte/time-range-picker'
  import type { TimePickerListProps } from '@hamur/ui-svelte/time-picker'
  import { timePickerListClassName } from '../../styles/time-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import TimeRangePickerOption from './time-range-picker-option.svelte'

  let {
    ref = $bindable(null),
    class: className,
    children: content,
    ...restProps
  }: TimePickerListProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TimeRangePickerPrimitive.List
  bind:ref
  data-slot="time-range-picker-list"
  class={cn(timePickerListClassName, className)}
  {...restProps}
>
  {#snippet children(data)}
    {#if content}
      {@render content(data)}
    {:else}
      {#each data.options as option (option.key)}
        <TimeRangePickerOption {option} />
      {/each}
    {/if}
  {/snippet}
</TimeRangePickerPrimitive.List>
