<script lang="ts">
  import { getTimePickerColumnLabel } from '@hamur/ui-dom/time-picker-primitive'
  import Part from '../internals/Part.svelte'
  import { usePart, useSelect } from '../internals/primitive.svelte'
  import { usePickerInstance } from '../date-picker/pickerParts.svelte'
  import type { TimePickerColumnLabelProps } from './types'

  /**
   * The visible heading of a Column. It is hidden from assistive technology, which hears the
   * Column's own name. Renders the column's name ("Hours") when it has no children.
   * Renders a `<div>` element.
   */
  let {
    ref = $bindable(null),
    type,
    children,
    ...rest
  }: TimePickerColumnLabelProps & { ref?: HTMLElementTagNameMap['div'] | null | undefined } = $props()
  const label = useSelect(usePickerInstance(), (state, options) =>
    getTimePickerColumnLabel(state, options, type),
  )
  const part = usePart('time-picker', 'columnLabel', () => ({ type }), () => ({ ...rest, children: content }), {
    ref: (node) => (ref = node as typeof ref),
  })
</script>

{#snippet content()}
  {#if children}
    {@render children()}
  {:else}
    {label.value}
  {/if}
{/snippet}

<Part {part} tag="div" />
