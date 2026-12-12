<script lang="ts">
  import { getTimePickerColumnView } from '@hamur/ui-dom/time-picker-primitive'
  import Part from '../internals/Part.svelte'
  import { usePart, useSelect } from '../internals/primitive.svelte'
  import { usePickerInstance } from '../date-picker/pickerParts.svelte'
  import TimePickerOption from './TimePickerOption.svelte'
  import type { TimePickerColumnProps } from './types'

  /**
   * The choices of one segment: a `listbox` named by its unit ("Hours"), with a roving tab stop.
   * Picking an option sets that segment and moves focus to the next Column. Renders only while the
   * field shows the segment, and an Option per value when it has no children.
   * Renders a `<div>` element.
   */
  let {
    ref = $bindable(null),
    type,
    step,
    hideUnavailable,
    children,
    ...rest
  }: TimePickerColumnProps & { ref?: HTMLElementTagNameMap['div'] | null | undefined } = $props()
  const view = useSelect(usePickerInstance(), (state, options) =>
    getTimePickerColumnView(state, options, type, { step, hideUnavailable }),
  )
  const part = usePart('time-picker', 'column', () => ({ type, step, hideUnavailable }), () => ({ ...rest, children: content }), {
    ref: (node) => (ref = node as typeof ref),
  })
</script>

{#snippet content()}
  {#if children}
    {@render children(view.value)}
  {:else}
    {#each view.value.options as option (option.key)}
      <TimePickerOption {option} />
    {/each}
  {/if}
{/snippet}

<Part {part} tag="div" />
