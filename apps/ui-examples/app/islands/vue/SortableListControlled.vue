<script setup lang="ts">
import { ref } from 'vue'
import { SortableList } from '@hamur/ui-vue/sortable-list'
import type { SortableListRootChangeEventDetails } from '@hamur/ui-vue/sortable-list'

const initial = ['Ship it', 'Write tests', 'Review docs', 'Tag the release']
const value = ref<string[]>(initial)
const change = ref('none yet')
function onValueChange(next: string[], details: SortableListRootChangeEventDetails<string>) {
  value.value = next
  change.value = `${details.item} from ${details.from + 1} to ${details.to + 1} by ${details.reason}`
}
function reset() {
  value.value = initial
  change.value = 'reset by the app'
}
</script>

<template>
  <div class="stack">
    <SortableList.Root class="sortable-list" :value="value" @value-change="onValueChange">
      <SortableList.List class="sortable-list-list" aria-label="Release steps">
        <template #item="item">
          <SortableList.Item :key="item" class="sortable-list-item" :value="item">
            <SortableList.Handle class="sortable-list-handle">
              <svg
                class="sortable-list-icon"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" />
              </svg>
            </SortableList.Handle>
            <span class="sortable-list-text">{{ item }}</span>
            <SortableList.MoveButton class="sortable-list-move" to="previous">
              <svg
                class="sortable-list-icon"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d="M6 15l6-6 6 6" />
              </svg>
            </SortableList.MoveButton>
            <SortableList.MoveButton class="sortable-list-move" to="next">
              <svg
                class="sortable-list-icon"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </SortableList.MoveButton>
          </SortableList.Item>
        </template>
      </SortableList.List>
    </SortableList.Root>
    <div class="row">
      <button type="button" class="button sortable-list-reset" @click="reset">Reset</button>
    </div>
    <p class="muted sortable-list-value">Order: {{ value.join(', ') }}</p>
    <p class="muted sortable-list-change">Last change: {{ change }}</p>
  </div>
</template>
