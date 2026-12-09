<script lang="ts">
  import type { Snippet } from 'svelte'
  import { useSelect } from '../internals/primitive.svelte'
  import { cascaderApi, useCascaderInstance, useCascaderRow } from './cascaderParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()

  const instance = useCascaderInstance('ItemText')!
  const row = useCascaderRow()
  const revision = useSelect(instance, (state) => state.revision)
  const text = $derived.by(() => {
    void revision.value
    const current = row?.row
    return current
      ? cascaderApi(instance).controller.getItemText(current.value, Boolean(current.column?.results))
      : ''
  })
</script>

{#if children}{@render children()}{:else}{text}{/if}
