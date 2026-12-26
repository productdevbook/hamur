<script lang="ts">
  import { SearchHighlight as SearchHighlightPrimitive } from '@hamur/ui-svelte/search-highlight'
  import type { SearchHighlightSearchProps } from '@hamur/ui-svelte/search-highlight'
  import { searchHighlightSearchClassName } from '../../styles/search-highlight.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: SearchHighlightSearchProps & {
    class?: ClassValue
  } = $props()
</script>

<SearchHighlightPrimitive.Search
  bind:ref
  data-slot="search-highlight-search"
  class={cn(searchHighlightSearchClassName, className)}
  {...restProps}
/>
