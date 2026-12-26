<script lang="ts">
  import { SearchHighlight as SearchHighlightPrimitive } from '@hamur/ui-svelte/search-highlight'
  import type { SearchHighlightCountProps } from '@hamur/ui-svelte/search-highlight'
  import { searchHighlightCountClassName } from '../../styles/search-highlight.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: SearchHighlightCountProps & {
    class?: ClassValue
  } = $props()
</script>

<SearchHighlightPrimitive.Count
  bind:ref
  data-slot="search-highlight-count"
  class={cn(searchHighlightCountClassName, className)}
  {...restProps}
/>
