<script lang="ts">
  import type { Snippet } from 'svelte'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet<[item: any, index: number]> | undefined } = $props()
  const value = useSelect(useInstance('sortable-list')!, (state) => state.value as readonly unknown[])
  const keyed = $derived(new Set(value.value).size === value.value.length)
</script>

{#if keyed}
  {#each value.value as item, index (item)}{@render children?.(item, index)}{/each}
{:else}
  {#each value.value as item, index (index)}{@render children?.(item, index)}{/each}
{/if}
