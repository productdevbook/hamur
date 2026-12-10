<script setup lang="ts">
import { SortableList } from '@hamur/ui-vue/sortable-list'
import { play } from '../play'

const tasks = [
  'Plan the sprint',
  'Review pull requests',
  'Fix the flaky test',
  'Write the release notes',
  'Update the changelog',
]
</script>

<template>
  <div class="stack">
    <h3 id="sortable-list-today" class="sortable-list-heading">Today</h3>
    <SortableList.Root class="sortable-list" :default-value="tasks" v-bind="play('Root')">
      <SortableList.List
        class="sortable-list-list"
        aria-labelledby="sortable-list-today"
        v-bind="play('List')"
      >
        <template #item="item">
          <SortableList.Item
            :key="item"
            class="sortable-list-item"
            :value="item"
            v-bind="play('Item')"
          >
            <SortableList.Handle class="sortable-list-handle" v-bind="play('Handle')">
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
          </SortableList.Item>
        </template>
      </SortableList.List>
    </SortableList.Root>
  </div>
</template>
