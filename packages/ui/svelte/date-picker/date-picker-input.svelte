<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DatePicker as DatePickerPrimitive } from '@hamur/ui-svelte/date-picker'
  import type { DatePickerInputProps } from '@hamur/ui-svelte/date-picker'
  import { datePickerInputClassName } from '../../styles/date-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import DatePickerSegment from './date-picker-segment.svelte'

  let {
    ref = $bindable(null),
    class: className,
    children: content,
    ...restProps
  }: DatePickerInputProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<DatePickerPrimitive.Input
  bind:ref
  data-slot="date-picker-input"
  class={cn(datePickerInputClassName, className)}
  {...restProps}
>
  {#snippet children(data)}
    {#if content}
      {@render content(data)}
    {:else}
      {#each data.segments as segment (segment.index)}
        <DatePickerSegment {segment} />
      {/each}
    {/if}
  {/snippet}
</DatePickerPrimitive.Input>
