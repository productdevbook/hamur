<script lang="ts">
  import { getBoundOptions } from '@hamur/ui-dom/bound-root'
  import { searchHighlightSearch } from '@hamur/ui-dom/search-highlight'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import SearchFieldRoot from '../search-field/parts/SearchFieldRoot.svelte'
  import type { SearchFieldRootProps } from '../search-field/types'
  import { provideSearchBoundary } from './searchHighlightParts.svelte'
  import type { SearchHighlightSearchProps } from './types'

  let { ref = $bindable(null), ...rest }: SearchHighlightSearchProps = $props()
  const instance = useInstance('search-highlight')
  if (!instance) {
    throw new Error(
      'Base UI: SearchHighlightRootContext is missing. SearchHighlight parts must be placed within <SearchHighlight.Root>.',
    )
  }
  provideSearchBoundary()
  const query = useSelect(instance, (state) => state.query as string)
  const merged = $derived({
    ...rest,
    ...getBoundOptions(instance, searchHighlightSearch),
    value: query.value,
  } as unknown as SearchFieldRootProps)
</script>

<SearchFieldRoot {...merged} bind:ref />
