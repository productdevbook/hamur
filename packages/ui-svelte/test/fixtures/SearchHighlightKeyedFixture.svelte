<script lang="ts">
  import { SearchField } from '../../src/search-field'
  import { SearchHighlight } from '../../src/search-highlight'

  let { lines }: { lines: string[] } = $props()
</script>

<SearchHighlight.Root defaultQuery="cat" defaultIndex={1}>
  <SearchHighlight.Search>
    <SearchField.Input aria-label="Find" />
  </SearchHighlight.Search>
  <SearchHighlight.Count data-testid="count" />
  <SearchHighlight.Content>
    {#each lines as line (line)}<p>{line}</p>{/each}
  </SearchHighlight.Content>
</SearchHighlight.Root>
