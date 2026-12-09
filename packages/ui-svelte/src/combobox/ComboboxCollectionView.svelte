<script lang="ts">
  import type { ComboboxCollectionProps } from './types'
  import { useComboboxDerivedItemsContext, useGroupItems } from './comboboxParts.svelte'

  // Renders the items of the group around it, or the filtered items of the combobox.
  let { children }: ComboboxCollectionProps = $props()

  const derivedItems = useComboboxDerivedItemsContext()
  const group = useGroupItems()
  const items = $derived<readonly any[]>(group?.items ?? derivedItems.value.filteredItems)
  // Each item keeps its element while the filter changes, as upstream's keyed items do. Items that
  // repeat (equal primitives) cannot be keys, so such a list is rendered by position.
  const unique = $derived(new Set(items).size === items.length)
</script>

{#if unique}
  {#each items as item, index (item)}{@render children?.(item, index)}{/each}
{:else}
  {#each items as item, index (index)}{@render children?.(item, index)}{/each}
{/if}
