<script lang="ts">
  import { getPaginationPrimitiveModel } from '@hamur/ui-dom/pagination'
  import { useSelect } from '../internals/primitive.svelte'
  import PaginationEntryProvider from './PaginationEntryProvider.svelte'
  import { usePaginationInstance } from './paginationParts.svelte'
  import type { PaginationCollectionProps } from './types'

  /**
   * Renders its `children` snippet once per entry of the page range: a page, or an ellipsis.
   * Entries are keyed by page, so a pressed item keeps its element and focus when the range moves.
   * Doesn't render its own HTML element.
   */
  let { children }: PaginationCollectionProps = $props()

  const model = useSelect(usePaginationInstance(), getPaginationPrimitiveModel)
</script>

{#each model.value.entries as entry, index (entry.key)}
  <PaginationEntryProvider {entry}>{@render children(entry, index)}</PaginationEntryProvider>
{/each}
