<script lang="ts">
  import { getOverflowListHiddenItems } from '@hamur/ui-dom/overflow-list'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import type { OverflowListHiddenItemsProps } from './types'

  /**
   * Calls its snippet once per hidden Item, in DOM order, with `{ value, index }`. Placed inside
   * the app's popup.
   * Doesn't render its own HTML element.
   */
  let { children }: OverflowListHiddenItemsProps = $props()

  const instance = useInstance('overflowList')
  if (!instance) {
    throw new Error(
      'Base UI: OverflowListRootContext is missing. OverflowList parts must be placed within ' +
        '<OverflowList.Root>.',
    )
  }
  const hidden = useSelect(instance, (state, options) => getOverflowListHiddenItems(state, options))
  const entries = $derived(hidden.value)
</script>

{#each entries as entry (entry.index)}
  {@render children(entry)}
{/each}
