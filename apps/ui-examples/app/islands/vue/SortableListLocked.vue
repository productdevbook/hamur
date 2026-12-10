<script setup lang="ts">
import { SortableList } from '@hamur/ui-vue/sortable-list'

const sections = ['Cover', 'Introduction', 'Method', 'Results', 'Appendix']
const locked = new Set(['Cover', 'Appendix'])
const canMove = ({ to, value }: { to: number; value: readonly string[] }) => !locked.has(value[to])
</script>

<template>
  <div class="stack">
    <SortableList.Root class="sortable-list" :default-value="sections" :can-move="canMove">
      <SortableList.List class="sortable-list-list" aria-label="Sections">
        <template #item="item">
          <SortableList.Item
            :key="item"
            class="sortable-list-item"
            :value="item"
            :disabled="locked.has(item)"
          >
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
            <span v-if="locked.has(item)" class="sortable-list-fixed">fixed</span>
          </SortableList.Item>
        </template>
      </SortableList.List>
    </SortableList.Root>
  </div>
</template>
