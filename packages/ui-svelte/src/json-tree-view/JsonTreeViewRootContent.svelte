<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { JsonTreeViewNode } from '@hamur/ui-core'
  import { checkJsonTreeViewParts } from '@hamur/ui-dom'
  import type { JsonTreeViewApi } from '@hamur/ui-dom/json-tree-view'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import Virtualizer from '../virtualizer/parts/VirtualizerRoot.svelte'
  import Empty from './parts/JsonTreeViewEmpty.svelte'
  import { provideTemplate, useJsonVersion } from './jsonTreeViewParts.svelte'

  let { children }: { children?: Snippet<[node: JsonTreeViewNode]> | undefined } = $props()
  const instance = useInstance('json-tree-view')!
  const api = instance.api as unknown as JsonTreeViewApi
  const version = useJsonVersion(instance)
  const own = useSelect(instance, (_, options) => Boolean(options.virtualized))
  const active = useSelect(instance, (state) => state.hostActive as boolean)
  const virtualized = $derived(own.value || active.value)
  const roots = $derived.by(() => {
    void version.value
    return api.getRoots()
  })
  const noMatches = $derived.by(() => {
    void version.value
    return api.getLabels().noMatches
  })
  provideTemplate({
    get template() {
      return children
    },
    get virtualized() {
      return virtualized
    },
  })
  $effect(() => checkJsonTreeViewParts({ part: 'Root', value: children }))
</script>

{#snippet virtualRow(row: { value: unknown })}
  {@const node = api.getNode(row.value)}
  {#if node}
    {@render children?.(node)}
  {/if}
{/snippet}

{#snippet message()}{noMatches}{/snippet}

{#if virtualized}
  <Virtualizer scrollElement={null} children={virtualRow} />
{:else}
  {#each roots as node (node.id)}
    {@render children?.(node)}
  {/each}
{/if}<Empty children={message} />
