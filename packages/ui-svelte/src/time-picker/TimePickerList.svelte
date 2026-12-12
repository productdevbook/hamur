<script lang="ts">
  import { getTimePickerListView } from '@hamur/ui-dom/time-picker-primitive'
  import Part from '../internals/Part.svelte'
  import { usePart, useSelect } from '../internals/primitive.svelte'
  import { usePickerInstance } from '../date-picker/pickerParts.svelte'
  import TimePickerOption from './TimePickerOption.svelte'
  import type { TimePickerListProps } from './types'

  /**
   * The times to choose from: a `listbox` named "Times" that holds the roving tab stop. Renders an
   * Option per time when it has no children, and calls a children snippet with the options.
   * Renders a `<div>` element.
   */
  let {
    ref = $bindable(null),
    step,
    hideUnavailable,
    children,
    ...rest
  }: TimePickerListProps & { ref?: HTMLElementTagNameMap['div'] | null | undefined } = $props()
  const view = useSelect(usePickerInstance(), (state, options) =>
    getTimePickerListView(state, options, { step, hideUnavailable }),
  )
  const part = usePart('time-picker', 'list', () => ({ step, hideUnavailable }), () => ({ ...rest, children: content }), {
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
