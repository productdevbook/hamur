<script setup lang="ts">
import { ref } from 'vue'
import { Tree } from '@hamur/ui-vue/tree'
import { play } from './_play'

const labels: Record<string, string> = {
  inbox: 'Inbox',
  archive: 'Archive',
  report: 'Report.pdf',
  invoice: 'Invoice.pdf',
  minutes: 'Minutes.txt',
  notes: 'Notes.md',
}
// Folders stay at the top level; mail moves between them or to the top level.
const folders = ['inbox', 'archive']

interface Move {
  items: string[]
  target: string | null
  position: 'before' | 'after' | 'inside'
}

// The children of each folder, and of the top level (`root`).
const lists = ref<Record<string, string[]>>({
  root: ['inbox', 'archive', 'notes'],
  inbox: ['report', 'invoice'],
  archive: ['minutes'],
})

function canMove({ items, target, position }: Move) {
  const movesFolder = items.some((value) => folders.includes(value))
  if (position === 'inside') {
    return target !== null && folders.includes(target) && !movesFolder
  }
  return !movesFolder || lists.value.root.includes(target!)
}

/** The app applies a move to its own data: out of the old lists, then into the new place. */
function onItemMove({ items, target, position }: Move) {
  const next: Record<string, string[]> = {}
  for (const [key, list] of Object.entries(lists.value)) {
    next[key] = list.filter((value) => !items.includes(value))
  }
  if (position === 'inside') {
    const key = target ?? 'root'
    next[key] = [...(next[key] ?? []), ...items]
  } else {
    const parent = Object.keys(next).find((key) => next[key].includes(target!))!
    const index = next[parent].indexOf(target!) + (position === 'after' ? 1 : 0)
    next[parent] = [...next[parent].slice(0, index), ...items, ...next[parent].slice(index)]
  }
  lists.value = next
}
</script>

<template>
  <div class="stack">
    <Tree.Root
      class="tree"
      aria-label="Mail"
      allow-move
      :default-expanded="folders"
      :can-move="canMove"
      @item-move="onItemMove"
      v-bind="play('Root')"
    >
      <Tree.Item
        v-for="value in lists.root"
        :key="value"
        :value="value"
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
            labels[value]
          }}</Tree.ItemText>
        </Tree.ItemContent>
        <Tree.Group v-if="lists[value]?.length" class="tree-group" v-bind="play('Group')">
          <Tree.Item
            v-for="child in lists[value]"
            :key="child"
            :value="child"
            class="tree-item"
            v-bind="play('Item')"
          >
            <Tree.ItemContent class="tree-row" v-bind="play('ItemContent')">
              <Tree.ItemToggle keep-mounted class="tree-toggle" v-bind="play('ItemToggle')" />
              <Tree.ItemText class="tree-text" v-bind="play('ItemText')">{{
                labels[child]
              }}</Tree.ItemText>
            </Tree.ItemContent>
          </Tree.Item>
        </Tree.Group>
      </Tree.Item>
    </Tree.Root>
    <p class="muted">Drag a row, or press Ctrl+X on it, move to a place and press Ctrl+V.</p>
  </div>
</template>
