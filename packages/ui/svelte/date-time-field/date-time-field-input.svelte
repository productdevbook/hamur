<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DateTimeField as DateTimeFieldPrimitive } from '@hamur/ui-svelte/date-time-field'
  import type { DateFieldInputProps } from '@hamur/ui-svelte/date-field'
  import { dateTimeFieldInputClassName } from '../../styles/date-time-field.ts'
  import { cn } from '../../styles/utils.ts'
  import DateTimeFieldSegment from './date-time-field-segment.svelte'

  let {
    ref = $bindable(null),
    class: className,
    children: content,
    ...restProps
  }: DateFieldInputProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<DateTimeFieldPrimitive.Input
  bind:ref
  data-slot="date-time-field-input"
  class={cn(dateTimeFieldInputClassName, className)}
  {...restProps}
>
  {#snippet children(data)}
    {#if content}
      {@render content(data)}
    {:else}
      {#each data.segments as segment (segment.index)}
        <DateTimeFieldSegment {segment} />
      {/each}
    {/if}
  {/snippet}
</DateTimeFieldPrimitive.Input>
