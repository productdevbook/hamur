<script lang="ts">
  import type { JsonTreeViewApi } from '@hamur/ui-dom/json-tree-view'
  import TreeGroup from '../tree/TreeGroup.svelte'
  import { requireRoot, requireRow, useTreeItemExpanded } from '../tree/treeParts.svelte'
  import type { JsonTreeViewGroupProps } from './types'
  import { useJsonVersion, useTemplate } from './jsonTreeViewParts.svelte'

  /**
   * The members of an item's node, each rendered by the Root's children snippet, shown while it
   * is open. Renders nothing in a `virtualized` tree, whose rows are flat. Renders a `<div>`.
   */
  let {
    keepMounted = false,
    hiddenUntilFound = false,
    ref = $bindable(null),
    ...rest
  }: JsonTreeViewGroupProps & { ref?: HTMLElementTagNameMap['div'] | null | undefined } = $props()

  const root = useTemplate()
  const instance = requireRoot()
  const row = requireRow()
  const api = instance.api as unknown as JsonTreeViewApi
  const expanded = useTreeItemExpanded(instance, () => row.row)
  const version = useJsonVersion(instance)
  const members = $derived.by(() => {
    void version.value
    const node = api.getNode(row.row.value)
    const shown = expanded.value || keepMounted || hiddenUntilFound
    return shown && node ? api.getMembers(node) : []
  })
</script>

{#snippet rows()}
  {#each members as member (member.id)}
    {@render root.template?.(member)}
  {/each}
{/snippet}

{#if !root.virtualized}
  <TreeGroup {keepMounted} {hiddenUntilFound} bind:ref {...rest} children={rows} />
{/if}
