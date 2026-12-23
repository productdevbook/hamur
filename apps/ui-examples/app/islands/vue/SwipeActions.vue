<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { SwipeActions } from '@hamur/ui-vue/swipe-actions'
import { play } from './_play'

const FILES = [
  { name: 'Report.pdf', details: '2.4 MB, edited today' },
  { name: 'Invoice.pdf', details: '180 KB, edited yesterday' },
  { name: 'Notes.md', details: '12 KB, edited Monday' },
]

const files = ref(FILES)
const status = ref('Swipe a row, or press More')
const removed = ref<{ name: string; index: number } | null>(null)
const list = useTemplateRef<HTMLUListElement>('list')
const undoButton = useTemplateRef<HTMLButtonElement>('undoButton')

function remove(name: string, verb: string) {
  const index = files.value.findIndex((file) => file.name === name)
  removed.value = { name, index }
  files.value = files.value.filter((file) => file.name !== name)
  status.value = `${verb} ${name}`
  // The row is gone: focus goes to the next row's Trigger, else the previous one's, else Undo.
  setTimeout(() => {
    const triggers = list.value!.querySelectorAll<HTMLElement>('.swipe-actions-trigger')
    const next = triggers[Math.min(index, triggers.length - 1)] ?? undoButton.value
    next?.focus()
  })
}

function undo() {
  const last = removed.value
  if (!last) return
  const next = files.value.slice()
  next.splice(last.index, 0, FILES.find((file) => file.name === last.name)!)
  files.value = next
  removed.value = null
  status.value = `Restored ${last.name}`
}
</script>

<template>
  <div class="stack">
  <ul ref="list" class="swipe-actions-list" aria-label="Files">
      <li v-for="file in files" :key="file.name">
        <SwipeActions.Root class="swipe-actions" v-bind="play('Root')">
          <SwipeActions.Actions side="start" class="swipe-actions-actions" v-bind="play('Actions')">
            <SwipeActions.Action
              class="swipe-actions-action"
              @click="status = `Pinned ${file.name}`"
              v-bind="play('Action')"
            >
              Pin
            </SwipeActions.Action>
          </SwipeActions.Actions>
          <SwipeActions.Content class="swipe-actions-content" v-bind="play('Content')">
            <span class="swipe-actions-body">
              <span class="swipe-actions-name">{{ file.name }}</span>
              <span class="swipe-actions-detail">{{ file.details }}</span>
            </span>
            <SwipeActions.Trigger
              class="swipe-actions-trigger"
              :aria-label="`Actions for ${file.name}`"
              v-bind="play('Trigger')"
            >
              More
            </SwipeActions.Trigger>
          </SwipeActions.Content>
          <SwipeActions.Actions class="swipe-actions-actions" v-bind="play('Actions')">
            <SwipeActions.Action
              class="swipe-actions-action"
              @click="remove(file.name, 'Archived')"
              v-bind="play('Action')"
            >
              Archive
            </SwipeActions.Action>
            <SwipeActions.Action
              class="swipe-actions-action swipe-actions-danger"
              full-swipe
              @click="remove(file.name, 'Deleted')"
              v-bind="play('Action')"
            >
              Delete
            </SwipeActions.Action>
          </SwipeActions.Actions>
        </SwipeActions.Root>
      </li>
  </ul>
  <div class="swipe-actions-bar">
    <p class="muted" role="status">{{ status }}</p>
    <button
      ref="undoButton"
      type="button"
      class="swipe-actions-button"
      :disabled="!removed"
      @click="undo"
    >
      Undo
    </button>
  </div>
  </div>
</template>
