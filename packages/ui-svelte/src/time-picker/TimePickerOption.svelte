<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import type { TimePickerOptionProps, TimePickerOptionState } from './types'

  /**
   * One choice of the List or of a Column: an `option`, selected when it is the value (the List)
   * or the field's part (a Column). Renders the option's label when it has no children.
   * Renders a `<div>` element.
   */
  let {
    ref = $bindable(null),
    option,
    children,
    ...rest
  }: TimePickerOptionProps & { ref?: HTMLElementTagNameMap['div'] | null | undefined } = $props()
  const part = usePart('time-picker', 'option', () => ({ key: option.key, option }), () => ({ ...rest, children: content }), {
    ref: (node) => (ref = node as typeof ref),
  })
</script>

{#snippet content()}
  {#if children}
    {@render children({ ...(part.state as TimePickerOptionState), option })}
  {:else}
    {option.label}
  {/if}
{/snippet}

<Part {part} tag="div" />
