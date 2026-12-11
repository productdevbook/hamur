<script setup lang="ts">
import { SortableList } from '@hamur/ui-vue/sortable-list'

const tracks = ['Morning light', 'Slow river', 'Paper planes', 'Night shift']
</script>

<template>
  <div class="stack">
    <SortableList.Root class="sortable-list" :default-value="tracks" drag-activator="item">
      <SortableList.List class="sortable-list-list" aria-label="Playlist">
        <template #item="item">
          <SortableList.Item
            :key="item"
            class="sortable-list-item sortable-list-draggable"
            :value="item"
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
          </SortableList.Item>
        </template>
      </SortableList.List>
    </SortableList.Root>
  </div>
</template>
