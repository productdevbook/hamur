<script lang="ts">
  import {
    SearchField,
    SearchFieldClear,
    SearchFieldIcon,
    SearchFieldInput,
  } from '../../../svelte/search-field'

  let { class: className, keepMounted = false }: { class?: string; keepMounted?: boolean } = $props()
</script>

<SearchField class={className}>
  <SearchFieldIcon />
  <SearchFieldInput aria-label="Search" />
  <SearchFieldClear {keepMounted} />
</SearchField>
