<script lang="ts">
  import { SearchHighlight as SearchHighlightPrimitive } from '@hamur/ui-svelte/search-highlight'
  import type { SearchHighlightRootProps } from '@hamur/ui-svelte/search-highlight'
  import { searchHighlightClassName } from '../../styles/search-highlight.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: SearchHighlightRootProps & {
    class?: ClassValue
  } = $props()
</script>

<SearchHighlightPrimitive.Root
  bind:ref
  data-slot="search-highlight"
  class={cn(searchHighlightClassName, className)}
  {...restProps}
/>
