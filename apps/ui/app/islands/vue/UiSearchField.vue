<script setup lang="ts">
import { Label } from '@hamur/ui/vue/label'
import {
  SearchField,
  SearchFieldClear,
  SearchFieldIcon,
  SearchFieldInput,
} from '@hamur/ui/vue/search-field'
</script>

<template>
  <div class="grid w-64 gap-2">
    <Label for="search-field-demo">Search</Label>
    <SearchField default-value="dialog">
      <SearchFieldIcon />
      <SearchFieldInput id="search-field-demo" placeholder="Search the docs" />
      <SearchFieldClear />
    </SearchField>
  </div>
</template>
