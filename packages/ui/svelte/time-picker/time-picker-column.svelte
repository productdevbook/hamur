<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { TimePicker as TimePickerPrimitive } from '@hamur/ui-svelte/time-picker'
  import type { TimePickerColumnProps } from '@hamur/ui-svelte/time-picker'
  import { timePickerColumnClassName } from '../../styles/time-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import TimePickerOption from './time-picker-option.svelte'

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

<TimePickerPrimitive.Column
  bind:ref
  data-slot="time-picker-column"
  class={cn(timePickerColumnClassName, className)}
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
</TimePickerPrimitive.Column>
