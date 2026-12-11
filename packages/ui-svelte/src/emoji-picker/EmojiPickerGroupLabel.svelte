<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import type { EmojiPickerGroupLabelProps } from './types'

  let {
    ref = $bindable(null),
    group,
    children,
    ...rest
  }: EmojiPickerGroupLabelProps & { ref?: HTMLElementTagNameMap['div'] | null | undefined } = $props()
  const uid = $props.id()
  const part = usePart('emoji-picker', 'groupLabel', () => ({ key: uid, group }), () => ({ ...rest, children: content }), {
    ref: (node) => (ref = node as typeof ref),
  })
</script>

{#snippet content()}
  {#if children}{@render children({ group })}{:else}{group.label}{/if}
{/snippet}

<Part {part} tag="div" />
