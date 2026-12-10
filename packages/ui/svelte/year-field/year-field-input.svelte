<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { YearField as YearFieldPrimitive } from '@hamur/ui-svelte/year-field'
  import type { DateFieldInputProps } from '@hamur/ui-svelte/date-field'
  import { yearFieldInputClassName } from '../../styles/year-field.ts'
  import { cn } from '../../styles/utils.ts'
  import YearFieldSegment from './year-field-segment.svelte'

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

<YearFieldPrimitive.Input
  bind:ref
  data-slot="year-field-input"
  class={cn(yearFieldInputClassName, className)}
  {...restProps}
>
  {#snippet children(data)}
    {#if content}
      {@render content(data)}
    {:else}
      {#each data.segments as segment (segment.index)}
        <YearFieldSegment {segment} />
      {/each}
    {/if}
  {/snippet}
</YearFieldPrimitive.Input>
