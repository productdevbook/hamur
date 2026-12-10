<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DateField as DateFieldPrimitive } from '@hamur/ui-svelte/date-field'
  import type { DateFieldInputProps } from '@hamur/ui-svelte/date-field'
  import { dateFieldInputClassName } from '../../styles/date-field.ts'
  import { cn } from '../../styles/utils.ts'
  import DateFieldSegment from './date-field-segment.svelte'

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

<DateFieldPrimitive.Input
  bind:ref
  data-slot="date-field-input"
  class={cn(dateFieldInputClassName, className)}
  {...restProps}
>
  {#snippet children(data)}
    {#if content}
      {@render content(data)}
    {:else}
      {#each data.segments as segment (segment.index)}
        <DateFieldSegment {segment} />
      {/each}
    {/if}
  {/snippet}
</DateFieldPrimitive.Input>
