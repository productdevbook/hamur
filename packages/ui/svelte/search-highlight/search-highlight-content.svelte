<script lang="ts">
  import { SearchHighlight as SearchHighlightPrimitive } from '@hamur/ui-svelte/search-highlight'
  import type { SearchHighlightContentProps } from '@hamur/ui-svelte/search-highlight'
  import { searchHighlightContentClassName } from '../../styles/search-highlight.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: SearchHighlightContentProps & {
    class?: ClassValue
  } = $props()
</script>

<SearchHighlightPrimitive.Content
  bind:ref
  data-slot="search-highlight-content"
  class={cn(searchHighlightContentClassName, className)}
  {...restProps}
/>
