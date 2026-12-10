<script lang="ts">
  import { getEmojiPickerView } from '@hamur/ui-dom/emoji-picker'
  import Part from '../internals/Part.svelte'
  import { useInstance, usePart, useSelect } from '../internals/primitive.svelte'
  import EmojiPickerGroup from './EmojiPickerGroup.svelte'
  import { useEmojiPickerNamed } from './emojiPickerParts.svelte'
  import type { EmojiPickerListProps } from './types'

  let {
    ref = $bindable(null),
    children,
    ...rest
  }: EmojiPickerListProps & { ref?: HTMLElementTagNameMap['div'] | null | undefined } = $props()
  const hooked = useEmojiPickerNamed(() => ({}), () => rest)
  const view = useSelect(useInstance('emoji-picker')!, (state, options) =>
    getEmojiPickerView(state, options),
  )
  const part = usePart('emoji-picker', 'list', hooked.slot, () => ({ ...hooked.rest(), children: content }), {
    ref: (node) => (ref = node as typeof ref),
  })
</script>

{#snippet content()}
  {#if view.value.status === 'ready'}
    {#if children}
      {@render children({ groups: view.value.window.groups, count: view.value.count })}
    {:else}
      {#each view.value.window.groups as group (group.id)}
        <EmojiPickerGroup {group} />
      {/each}
    {/if}
  {/if}
{/snippet}

<Part {part} tag="div" />
