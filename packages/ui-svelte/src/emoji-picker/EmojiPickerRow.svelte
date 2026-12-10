<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import EmojiPickerItem from './EmojiPickerItem.svelte'
  import type { EmojiPickerRowProps } from './types'

  let {
    ref = $bindable(null),
    row,
    children,
    ...rest
  }: EmojiPickerRowProps & { ref?: HTMLElementTagNameMap['div'] | null | undefined } = $props()
  const uid = $props.id()
  const part = usePart('emoji-picker', 'row', () => ({ key: uid, row }), () => ({ ...rest, children: content }), {
    ref: (node) => (ref = node as typeof ref),
  })
</script>

{#snippet content()}
  {#if children}
    {@render children({ row, cells: row.cells })}
  {:else}
    {#each row.cells as cell (cell.key)}
      <EmojiPickerItem {cell} />
    {/each}
  {/if}
{/snippet}

<Part {part} tag="div" />
