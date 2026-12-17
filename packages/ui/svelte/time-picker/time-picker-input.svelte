<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { TimePicker as TimePickerPrimitive } from '@hamur/ui-svelte/time-picker'
  import type { TimePickerInputProps } from '@hamur/ui-svelte/time-picker'
  import { datePickerInputClassName } from '../../styles/date-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import TimePickerSegment from './time-picker-segment.svelte'

  let {
    ref = $bindable(null),
    class: className,
    children: content,
    ...restProps
  }: TimePickerInputProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<TimePickerPrimitive.Input
  bind:ref
  data-slot="time-picker-input"
  class={cn(datePickerInputClassName, className)}
  {...restProps}
>
  {#snippet children(data)}
    {#if content}
      {@render content(data)}
    {:else}
      {#each data.segments as segment (segment.index)}
        <TimePickerSegment {segment} />
      {/each}
    {/if}
  {/snippet}
</TimePickerPrimitive.Input>
