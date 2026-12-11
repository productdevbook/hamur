<script lang="ts">
  import { Label } from '@hamur/ui/svelte/label'
  import {
    SearchField,
    SearchFieldClear,
    SearchFieldIcon,
    SearchFieldInput,
  } from '@hamur/ui/svelte/search-field'
</script>

<div class="grid w-64 gap-2">
  <Label for="search-field-demo">Search</Label>
  <SearchField defaultValue="dialog">
    <SearchFieldIcon />
    <SearchFieldInput id="search-field-demo" placeholder="Search the docs" />
    <SearchFieldClear />
  </SearchField>
</div>
