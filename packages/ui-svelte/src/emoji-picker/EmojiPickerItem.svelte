<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import type { EmojiPickerItemProps, EmojiPickerItemState } from './types'

  let {
    ref = $bindable(null),
    cell,
    children,
    ...rest
  }: EmojiPickerItemProps & { ref?: HTMLElementTagNameMap['div'] | null | undefined } = $props()
  const uid = $props.id()
  const part = usePart('emoji-picker', 'item', () => ({ key: uid, cell }), () => ({ ...rest, children: content }), {
    ref: (node) => (ref = node as typeof ref),
  })
</script>

{#snippet content()}
  {#if children}
    {@render children({ ...(part.state as EmojiPickerItemState), cell })}
  {:else if cell.custom && cell.entry.src}
    <img src={cell.entry.src} alt="" draggable="false" />
  {:else}
    {cell.emoji}
  {/if}
{/snippet}

<Part {part} tag="div" />
