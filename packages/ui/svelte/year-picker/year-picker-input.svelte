<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { YearPicker as YearPickerPrimitive } from '@hamur/ui-svelte/year-picker'
  import type { YearPickerInputProps } from '@hamur/ui-svelte/year-picker'
  import { yearPickerInputClassName } from '../../styles/year-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import YearPickerSegment from './year-picker-segment.svelte'

  let {
    ref = $bindable(null),
    class: className,
    children: content,
    ...restProps
  }: YearPickerInputProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<YearPickerPrimitive.Input
  bind:ref
  data-slot="year-picker-input"
  class={cn(yearPickerInputClassName, className)}
  {...restProps}
>
  {#snippet children(data)}
    {#if content}
      {@render content(data)}
    {:else}
      {#each data.segments as segment (segment.index)}
        <YearPickerSegment {segment} />
      {/each}
    {/if}
  {/snippet}
</YearPickerPrimitive.Input>
