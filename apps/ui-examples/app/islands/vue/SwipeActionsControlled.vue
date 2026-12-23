<script setup lang="ts">
import { ref } from 'vue'
import { SwipeActions } from '@hamur/ui-vue/swipe-actions'
import type { SwipeActionsOpenSideChangeEventDetails } from '@hamur/ui-core'
import { play } from './_play'

const openSide = ref<'start' | 'end' | null>(null)
const reason = ref('none')

function change(side: 'start' | 'end' | null, details: SwipeActionsOpenSideChangeEventDetails) {
  openSide.value = side
  reason.value = details.reason
}
</script>

<template>
  <div class="stack">
  <div class="swipe-actions-list">
    <SwipeActions.Root
      class="swipe-actions"
      :open-side="openSide"
      @open-side-change="change"
      v-bind="play('Root')"
    >
      <SwipeActions.Actions side="start" class="swipe-actions-actions" v-bind="play('Actions')">
        <SwipeActions.Action class="swipe-actions-action" v-bind="play('Action')">Pin</SwipeActions.Action>
      </SwipeActions.Actions>
      <SwipeActions.Content class="swipe-actions-content" v-bind="play('Content')">
        <span class="swipe-actions-body">
          <span class="swipe-actions-name">Weekly summary</span>
          <span class="swipe-actions-detail">The app holds which side is open</span>
        </span>
        <SwipeActions.Trigger
          class="swipe-actions-trigger"
          aria-label="Actions for Weekly summary"
          v-bind="play('Trigger')"
        >
          More
        </SwipeActions.Trigger>
      </SwipeActions.Content>
      <SwipeActions.Actions class="swipe-actions-actions" v-bind="play('Actions')">
        <SwipeActions.Action class="swipe-actions-action" v-bind="play('Action')">Archive</SwipeActions.Action>
      </SwipeActions.Actions>
    </SwipeActions.Root>
  </div>
  <div class="swipe-actions-bar">
    <button type="button" class="swipe-actions-button" @click="openSide = 'start'">
      Show start
    </button>
    <button type="button" class="swipe-actions-button" @click="openSide = 'end'">
      Show end
    </button>
  </div>
  <p class="muted">Open side: {{ openSide ?? 'none' }}. Last reason: {{ reason }}.</p>
  </div>
</template>
