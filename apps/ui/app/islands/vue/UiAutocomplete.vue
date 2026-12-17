<script setup lang="ts">
import {
  Autocomplete,
  AutocompleteClear,
  AutocompleteCollection,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteInputGroup,
  AutocompleteItem,
  AutocompleteList,
  AutocompletePopup,
  AutocompletePortal,
  AutocompletePositioner,
  AutocompleteTrigger,
} from '@hamur/ui/vue/autocomplete'

const tags = [
  'accessibility',
  'animation',
  'bug',
  'documentation',
  'feature',
  'performance',
  'refactor',
  'security',
]
</script>

<template>
  <Autocomplete :items="tags">
    <AutocompleteInputGroup class="w-72 max-w-full">
      <AutocompleteInput aria-label="Tag" placeholder="Search tags" />
      <AutocompleteClear />
      <AutocompleteTrigger />
    </AutocompleteInputGroup>
    <AutocompletePortal>
      <AutocompletePositioner>
        <AutocompletePopup>
          <AutocompleteEmpty>No tags found.</AutocompleteEmpty>
          <AutocompleteList aria-label="Tags">
            <AutocompleteCollection v-slot="tag">
              <AutocompleteItem :key="tag" :value="tag">{{ tag }}</AutocompleteItem>
            </AutocompleteCollection>
          </AutocompleteList>
        </AutocompletePopup>
      </AutocompletePositioner>
    </AutocompletePortal>
  </Autocomplete>
</template>
