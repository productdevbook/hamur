<script setup lang="ts">
import { ref } from 'vue'
import { Tree } from '@hamur/ui-vue/tree'
import { play } from '../play'

interface File {
  value: string
  label: string
}

const folders = [
  { value: 'reports', label: 'Reports' },
  { value: 'invoices', label: 'Invoices' },
  { value: 'drafts', label: 'Drafts' },
]

// What the server holds: Drafts is empty, so it turns into a leaf once loaded.
const server: Record<string, File[]> = {
  reports: [
    { value: 'q1', label: 'Q1 2026.pdf' },
    { value: 'q2', label: 'Q2 2026.pdf' },
  ],
  invoices: [{ value: 'inv-104', label: 'Invoice 104.pdf' }],
  drafts: [],
}

function fetchChildren(value: string, signal: AbortSignal) {
  return new Promise<File[]>((resolve, reject) => {
    const timer = setTimeout(() => resolve(server[value]), 600)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })
}

const loaded = ref<Record<string, File[]>>({})
async function loadChildren(value: string, { signal }: { signal: AbortSignal }) {
  const children = await fetchChildren(value, signal)
  loaded.value = { ...loaded.value, [value]: children }
  return children.map((child) => child.value)
}
</script>

<template>
  <Tree.Root
    class="tree"
    aria-label="Documents"
    :load-children="loadChildren"
    v-bind="play('Root')"
  >
    <Tree.Item
      v-for="folder in folders"
      :key="folder.value"
      :value="folder.value"
      expandable
      class="tree-item"
      v-bind="play('Item')"
    >
      <Tree.ItemContent class="tree-row" v-bind="play('ItemContent')">
        <Tree.ItemToggle keep-mounted class="tree-toggle" v-bind="play('ItemToggle')">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M6 4l4 4-4 4" />
          </svg>
        </Tree.ItemToggle>
        <Tree.ItemText class="tree-text" v-bind="play('ItemText')">{{
          folder.label
        }}</Tree.ItemText>
      </Tree.ItemContent>
      <Tree.Group v-if="loaded[folder.value]?.length" class="tree-group" v-bind="play('Group')">
        <Tree.Item
          v-for="file in loaded[folder.value]"
          :key="file.value"
          :value="file.value"
          class="tree-item"
          v-bind="play('Item')"
        >
          <Tree.ItemContent class="tree-row" v-bind="play('ItemContent')">
            <Tree.ItemToggle keep-mounted class="tree-toggle" v-bind="play('ItemToggle')" />
            <Tree.ItemText class="tree-text" v-bind="play('ItemText')">{{
              file.label
            }}</Tree.ItemText>
          </Tree.ItemContent>
        </Tree.Item>
      </Tree.Group>
    </Tree.Item>
  </Tree.Root>
</template>
