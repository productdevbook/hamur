<script lang="ts">
  import { isSearchHighlightQuery } from '@hamur/ui-core'
  import { searchHighlightCountText } from '@hamur/ui-dom/search-highlight'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import type { SearchHighlightCountProps } from './types'

  let { children }: Pick<SearchHighlightCountProps, 'children'> = $props()
  const instance = useInstance('search-highlight')!
  const query = useSelect(instance, (state) => state.query as string)
  const index = useSelect(instance, (state) => state.index as number)
  const count = useSelect(instance, (state) => state.count as number)
  const limited = useSelect(instance, (state) => state.limited as boolean)
  const minLength = useSelect(instance, (_, options) => options.minLength as number)
  const text = useSelect(instance, searchHighlightCountText)
</script>

{#if children}{@render children({
    query: query.value,
    index: index.value,
    count: count.value,
    limited: limited.value,
    searching: isSearchHighlightQuery(query.value, minLength.value),
  })}{:else}{text.value}{/if}
