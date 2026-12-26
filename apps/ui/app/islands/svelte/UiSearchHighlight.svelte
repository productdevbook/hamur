<script lang="ts">
  import { SearchFieldInput } from '@hamur/ui/svelte/search-field/index.js'
  import {
    SearchHighlight,
    SearchHighlightContent,
    SearchHighlightCount,
    SearchHighlightNext,
    SearchHighlightPrevious,
    SearchHighlightSearch,
  } from '@hamur/ui/svelte/search-highlight/index.js'
</script>

<SearchHighlight defaultQuery="bread" class="max-w-80">
  <SearchHighlightSearch>
    <SearchFieldInput aria-label="Find in note" class="px-2.5" />
  </SearchHighlightSearch>
  <SearchHighlightCount />
  <SearchHighlightPrevious>↑</SearchHighlightPrevious>
  <SearchHighlightNext>↓</SearchHighlightNext>
  <SearchHighlightContent>
      <p dir="auto">Let the bread cool on a rack. Wrap the bread in a clean towel before storing it.</p>
    </SearchHighlightContent>
</SearchHighlight>
