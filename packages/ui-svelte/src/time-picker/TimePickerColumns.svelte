<script lang="ts">
  import { getTimePickerColumns } from '@hamur/ui-dom/time-picker-primitive'
  import Part from '../internals/Part.svelte'
  import { usePart, useSelect } from '../internals/primitive.svelte'
  import { usePickerInstance } from '../date-picker/pickerParts.svelte'
  import TimePickerColumn from './TimePickerColumn.svelte'
  import type { TimePickerColumnsProps } from './types'

  /**
   * The group of Columns, one per segment of the field, named like the popup. Renders a Column for
   * each segment the field shows, in its order, when it has no children.
   * Renders a `<div>` element.
   */
  let {
    ref = $bindable(null),
    children,
    ...rest
  }: TimePickerColumnsProps & { ref?: HTMLElementTagNameMap['div'] | null | undefined } = $props()
  const types = useSelect(usePickerInstance(), (state, options) =>
    getTimePickerColumns(state, options).join(' '),
  )
  const part = usePart('time-picker', 'columns', () => ({}), () => ({ ...rest, children: content }), {
    ref: (node) => (ref = node as typeof ref),
  })
</script>

{#snippet content()}
  {#if children}
    {@render children()}
  {:else}
    {#each types.value.split(' ').filter(Boolean) as type (type)}
      <TimePickerColumn type={type as any} />
    {/each}
  {/if}
{/snippet}

<Part {part} tag="div" />
