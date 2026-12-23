<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { SearchField } from '@hamur/ui-vue/search-field'
import { SearchHighlight } from '@hamur/ui-vue/search-highlight'
import { Virtualizer, type VirtualizerActions } from '@hamur/ui-vue/virtualizer'

const requests = ['GET /', 'GET /assets/app.js', 'POST /api/session', 'GET /api/projects']
const rows = Array.from({ length: 10000 }, (_, index) => index)
const line = (index: number) =>
  `${index + 1} ${requests[index % requests.length]} ${index % 997 === 996 ? 500 : 200}`

const list = useTemplateRef<VirtualizerActions>('list')
const source = {
  count: rows.length,
  getText: line,
  scrollToIndex: (index: number) => list.value?.scrollToIndex(index, { align: 'center' }),
}
</script>

<template>
  <SearchHighlight.Root class="find-box" :source="source">
    <div class="find-bar">
      <SearchHighlight.Search class="find-field">
        <SearchField.Input
          class="input find-input"
          aria-label="Find in the requests"
          placeholder="Find, for example 500"
        />
        <SearchField.Clear class="find-clear">×</SearchField.Clear>
      </SearchHighlight.Search>
      <SearchHighlight.Count class="find-count" />
      <SearchHighlight.Previous class="button find-step">↑</SearchHighlight.Previous>
      <SearchHighlight.Next class="button find-step">↓</SearchHighlight.Next>
    </div>
    <SearchHighlight.Content>
      <Virtualizer
        ref="list"
        class="find-log"
        style="height: 240px"
        role="list"
        aria-label="Server requests"
        tabindex="0"
        :items="rows"
        :estimated-item-height="24"
      >
        <template #default="{ item, props }">
          <div v-bind="props" role="listitem" class="find-row">{{ line(item) }}</div>
        </template>
      </Virtualizer>
    </SearchHighlight.Content>
  </SearchHighlight.Root>
</template>
