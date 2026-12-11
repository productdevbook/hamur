<script setup lang="ts">
import { ref } from 'vue'
import { GridList } from '@hamur/ui-vue/grid-list'
import { play } from './_play'

interface File {
  value: string
  name: string
  details: string
}

const files = ref<File[]>([
  { value: 'report', name: 'Report.pdf', details: '2.4 MB, edited today' },
  { value: 'invoice', name: 'Invoice.pdf', details: '180 KB, edited yesterday' },
  { value: 'notes', name: 'Notes.md', details: '12 KB, edited Monday' },
  { value: 'photo', name: 'Photo.jpg', details: '3.1 MB, edited last week' },
])
const last = ref('none')

function remove(file: File) {
  files.value = files.value.filter((f) => f.value !== file.value)
  last.value = `Deleted ${file.name}`
}
</script>

<template>
  <div class="stack">
    <GridList.Root
      class="grid-list"
      aria-label="Files"
      selectable
      default-value="report"
      v-bind="play('Root')"
    >
      <GridList.Item
        v-for="file in files"
        :key="file.value"
        :value="file.value"
        class="grid-list-item"
        @action="last = `Opened ${file.name}`"
        v-bind="play('Item')"
      >
        <GridList.ItemContent class="grid-list-cell" v-bind="play('ItemContent')">
          <span class="grid-list-body">
            <GridList.ItemText class="grid-list-text" v-bind="play('ItemText')">{{
              file.name
            }}</GridList.ItemText>
            <GridList.ItemDescription
              class="grid-list-description"
              v-bind="play('ItemDescription')"
              >{{ file.details }}</GridList.ItemDescription
            >
          </span>
          <button type="button" class="grid-list-action" @click="last = `Shared ${file.name}`">
            Share
          </button>
          <button
            type="button"
            class="grid-list-action"
            :aria-label="`Delete ${file.name}`"
            @click="remove(file)"
          >
            Delete
          </button>
        </GridList.ItemContent>
      </GridList.Item>
      <GridList.Empty class="grid-list-empty" v-bind="play('Empty')">No files</GridList.Empty>
    </GridList.Root>
    <p class="muted">Last action: {{ last }}</p>
  </div>
</template>
