<script lang="ts">
  import { SearchField } from '../../../src/search-field'
  import { SearchHighlight } from '../../../src/search-highlight'
</script>

<SearchHighlight.Root defaultQuery="Saved">
  <SearchHighlight.Search>
    <SearchField.Input aria-label="Find" />
  </SearchHighlight.Search>
  <SearchHighlight.Count />
  <SearchHighlight.Previous>Previous</SearchHighlight.Previous>
  <SearchHighlight.Next>Next</SearchHighlight.Next>
  <SearchHighlight.Content>Saved addresses</SearchHighlight.Content>
</SearchHighlight.Root>
