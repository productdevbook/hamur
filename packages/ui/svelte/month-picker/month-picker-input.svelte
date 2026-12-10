<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MonthPicker as MonthPickerPrimitive } from '@hamur/ui-svelte/month-picker'
  import type { MonthPickerInputProps } from '@hamur/ui-svelte/month-picker'
  import { monthPickerInputClassName } from '../../styles/month-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import MonthPickerSegment from './month-picker-segment.svelte'

  let {
    ref = $bindable(null),
    class: className,
    children: content,
    ...restProps
  }: MonthPickerInputProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<MonthPickerPrimitive.Input
  bind:ref
  data-slot="month-picker-input"
  class={cn(monthPickerInputClassName, className)}
  {...restProps}
>
  {#snippet children(data)}
    {#if content}
      {@render content(data)}
    {:else}
      {#each data.segments as segment (segment.index)}
        <MonthPickerSegment {segment} />
      {/each}
    {/if}
  {/snippet}
</MonthPickerPrimitive.Input>
