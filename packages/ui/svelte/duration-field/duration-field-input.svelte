<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DurationField as DurationFieldPrimitive } from '@hamur/ui-svelte/duration-field'
  import type { DateFieldInputProps } from '@hamur/ui-svelte/date-field'
  import { durationFieldInputClassName } from '../../styles/duration-field.ts'
  import { cn } from '../../styles/utils.ts'
  import DurationFieldSegment from './duration-field-segment.svelte'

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

<DurationFieldPrimitive.Input
  bind:ref
  data-slot="duration-field-input"
  class={cn(durationFieldInputClassName, className)}
  {...restProps}
>
  {#snippet children(data)}
    {#if content}
      {@render content(data)}
    {:else}
      {#each data.segments as segment (segment.index)}
        <DurationFieldSegment {segment} />
      {/each}
    {/if}
  {/snippet}
</DurationFieldPrimitive.Input>
