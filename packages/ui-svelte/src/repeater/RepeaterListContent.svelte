<script lang="ts">
  import { untrack } from 'svelte'
  import type { Snippet } from 'svelte'
  import type { RepeaterRow } from '@hamur/ui-core'
  import { selectRepeaterRows } from '@hamur/ui-dom/repeater'
  import type { RepeaterOptions, RepeaterView } from '@hamur/ui-dom/repeater'
  import { useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet<[item: any, row: RepeaterRow]> | undefined } = $props()
  const instance = useInstance('repeater')!
  const value = useSelect(instance, (state) => state.value as readonly unknown[])
  const removal = useSelect(instance, (state) => state.removal as unknown)
  const name = useSelect(instance, (_, options) => options.name as string | undefined)
  const getItemKey = useSelect(instance, (_, options) => options.getItemKey as unknown)
  const rows = $derived.by(() => {
    void [value.value, removal.value, name.value, getItemKey.value]
    return untrack(() =>
      selectRepeaterRows(
        instance.state as unknown as RepeaterView,
        instance.options as unknown as RepeaterOptions,
      ),
    )
  })
  const keyed = $derived(new Set(rows.map((row) => row.key)).size === rows.length)
</script>

{#if keyed}
  {#each rows as row (row.key)}{@render children?.(row.item, row)}{/each}
{:else}
  {#each rows as row, index (index)}{@render children?.(row.item, row)}{/each}
{/if}
