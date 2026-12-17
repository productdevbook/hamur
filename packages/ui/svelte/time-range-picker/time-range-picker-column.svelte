<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-svelte/time-range-picker'
  import type { TimePickerColumnProps } from '@hamur/ui-svelte/time-picker'
  import { timePickerColumnClassName } from '../../styles/time-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import TimeRangePickerOption from './time-range-picker-option.svelte'

  let {
    ref = $bindable(null),
    class: className,
    children: content,
    ...restProps
  }: TimePickerColumnProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TimeRangePickerPrimitive.Column
  bind:ref
  data-slot="time-range-picker-column"
  class={cn(timePickerColumnClassName, className)}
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
</TimeRangePickerPrimitive.Column>
