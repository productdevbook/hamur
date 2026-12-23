<script setup lang="ts">
import { ref } from 'vue'
import { GridList } from '@hamur/ui-vue/grid-list'
import { SwipeActions } from '@hamur/ui-vue/swipe-actions'
import { play } from './_play'

const files = ref([
  { name: 'Report.pdf', details: '2.4 MB, edited today' },
  { name: 'Invoice.pdf', details: '180 KB, edited yesterday' },
  { name: 'Notes.md', details: '12 KB, edited Monday' },
])
const last = ref('none')

function remove(name: string) {
  files.value = files.value.filter((file) => file.name !== name)
  last.value = `Deleted ${name}`
}
</script>

<template>
  <div class="stack">
  <GridList.Root class="swipe-actions-list" aria-label="Files">
    <GridList.Item v-for="file in files" :key="file.name"
      :value="file.name"
      class="swipe-actions-item"
      @action="last = `Opened ${file.name}`"
    >
      <GridList.ItemContent>
        <SwipeActions.Root class="swipe-actions" v-bind="play('Root')">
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
              @click="last = `Shared ${file.name}`"
              v-bind="play('Action')"
            >
              Share
            </SwipeActions.Action>
            <SwipeActions.Action
              class="swipe-actions-action swipe-actions-danger"
              @click="remove(file.name)"
              v-bind="play('Action')"
            >
              Delete
            </SwipeActions.Action>
          </SwipeActions.Actions>
        </SwipeActions.Root>
      </GridList.ItemContent>
    </GridList.Item>
  </GridList.Root>
  <p class="muted">Last action: {{ last }}</p>
  </div>
</template>
