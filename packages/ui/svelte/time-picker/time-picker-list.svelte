<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { TimePicker as TimePickerPrimitive } from '@hamur/ui-svelte/time-picker'
  import type { TimePickerListProps } from '@hamur/ui-svelte/time-picker'
  import { timePickerListClassName } from '../../styles/time-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import TimePickerOption from './time-picker-option.svelte'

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

<TimePickerPrimitive.List
  bind:ref
  data-slot="time-picker-list"
  class={cn(timePickerListClassName, className)}
  {...restProps}
>
  {#snippet children(data)}
    {#if content}
      {@render content(data)}
    {:else}
      {#each data.options as option (option.key)}
        <TimePickerOption {option} />
      {/each}
    {/if}
  {/snippet}
</TimePickerPrimitive.List>
