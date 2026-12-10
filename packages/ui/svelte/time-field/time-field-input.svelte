<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { TimeField as TimeFieldPrimitive } from '@hamur/ui-svelte/time-field'
  import type { DateFieldInputProps } from '@hamur/ui-svelte/date-field'
  import { timeFieldInputClassName } from '../../styles/time-field.ts'
  import { cn } from '../../styles/utils.ts'
  import TimeFieldSegment from './time-field-segment.svelte'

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

<TimeFieldPrimitive.Input
  bind:ref
  data-slot="time-field-input"
  class={cn(timeFieldInputClassName, className)}
  {...restProps}
>
  {#snippet children(data)}
    {#if content}
      {@render content(data)}
    {:else}
      {#each data.segments as segment (segment.index)}
        <TimeFieldSegment {segment} />
      {/each}
    {/if}
  {/snippet}
</TimeFieldPrimitive.Input>
