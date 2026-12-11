<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import EmojiPickerGroupLabel from './EmojiPickerGroupLabel.svelte'
  import EmojiPickerRow from './EmojiPickerRow.svelte'
  import type { EmojiPickerGroupProps } from './types'

  let {
    ref = $bindable(null),
    group,
    children,
    ...rest
  }: EmojiPickerGroupProps & { ref?: HTMLElementTagNameMap['div'] | null | undefined } = $props()
  const uid = $props.id()
  const part = usePart('emoji-picker', 'group', () => ({ key: uid, group }), () => ({ ...rest, children: content }), {
    ref: (node) => (ref = node as typeof ref),
  })
</script>

{#snippet content()}
  {#if children}
    {@render children({ group, rows: group.rows })}
  {:else}
    <EmojiPickerGroupLabel {group} />
    {#each group.rows as row (row.index)}
      <EmojiPickerRow {row} />
    {/each}
  {/if}
{/snippet}

<Part {part} tag="div" />
