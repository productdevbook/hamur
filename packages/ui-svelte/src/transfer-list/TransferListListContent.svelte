<script lang="ts">
  import type { Snippet } from 'svelte'
  import { transferListShownOf } from '@hamur/ui-dom/transfer-list-primitive'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet<[item: any, index: number]> | undefined } = $props()
  const shown = useSelect(useInstance('transfer-list-list')!, transferListShownOf)
  const keyed = $derived(new Set(shown.value).size === shown.value.length)
</script>

{#if keyed}
  {#each shown.value as item, index (item)}{@render children?.(item, index)}{/each}
{:else}
  {#each shown.value as item, index (index)}{@render children?.(item, index)}{/each}
{/if}
