<script lang="ts" generics="Item">
  import { getBreadcrumbCollectionEntries, warnBreadcrumbCollapse } from '@hamur/ui-dom/breadcrumb'
  import { useSelect } from '../internals/primitive.svelte'
  import { useBreadcrumbInstance } from './breadcrumbParts.svelte'
  import type { BreadcrumbCollectionProps } from './types'

  /**
   * Renders its `children` snippet once per entry of the trail: each visible level, and one
   * ellipsis entry for the levels a collapsed trail hides. Doesn't render its own HTML element.
   */
  let { items, maxItems, itemsBeforeCollapse, itemsAfterCollapse, children }: BreadcrumbCollectionProps<Item> =
    $props()

  const instance = useBreadcrumbInstance()
  const labels = useSelect(instance, (_, options) => options.labels)
  const entries = $derived(
    getBreadcrumbCollectionEntries({ labels: labels.value }, items, {
      maxItems,
      itemsBeforeCollapse,
      itemsAfterCollapse,
    }),
  )

  $effect(() => warnBreadcrumbCollapse({ maxItems, itemsBeforeCollapse, itemsAfterCollapse }))
</script>

{#each entries as entry, index (entry.key)}
  {@render children(entry, index)}
{/each}
