<script lang="ts">
  import { Field } from '../../../src/field'
  import { SearchField } from '../../../src/search-field'
</script>

<Field.Root name="q">
  <Field.Label>Search</Field.Label>
  <SearchField.Root defaultValue="cats">
    <SearchField.Icon />
    <SearchField.Input />
    <SearchField.Clear />
  </SearchField.Root>
</Field.Root>
<SearchField.Root>
  <SearchField.Icon />
  <SearchField.Input id="site-search" type="search" />
  <SearchField.Clear />
</SearchField.Root>
<p>after</p>
