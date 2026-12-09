<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MonthField as MonthFieldPrimitive } from '@hamur/ui-svelte/month-field'
  import type { DateFieldInputProps } from '@hamur/ui-svelte/date-field'
  import { monthFieldInputClassName } from '../../styles/month-field.ts'
  import { cn } from '../../styles/utils.ts'
  import MonthFieldSegment from './month-field-segment.svelte'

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

<MonthFieldPrimitive.Input
  bind:ref
  data-slot="month-field-input"
  class={cn(monthFieldInputClassName, className)}
  {...restProps}
>
  {#snippet children(data)}
    {#if content}
      {@render content(data)}
    {:else}
      {#each data.segments as segment (segment.index)}
        <MonthFieldSegment {segment} />
      {/each}
    {/if}
  {/snippet}
</MonthFieldPrimitive.Input>
