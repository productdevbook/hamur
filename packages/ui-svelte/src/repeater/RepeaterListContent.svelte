<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { RepeaterRow } from '@hamur/ui-core'
  import { selectRepeaterRows } from '@hamur/ui-dom/repeater'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet<[item: any, row: RepeaterRow]> | undefined } = $props()
  const instance = useInstance('repeater')!
  const selected = useSelect(instance, selectRepeaterRows)
  const rows = $derived(selected.value)
  const keyed = $derived(new Set(rows.map((row) => row.key)).size === rows.length)
</script>

{#if keyed}
  {#each rows as row (row.key)}{@render children?.(row.item, row)}{/each}
{:else}
  {#each rows as row, index (index)}{@render children?.(row.item, row)}{/each}
{/if}
