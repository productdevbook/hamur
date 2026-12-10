<script setup lang="ts">
import { SortableList } from '@hamur/ui-vue/sortable-list'

const shortcuts = ['Photos', 'Music', 'Maps', 'Notes', 'Mail', 'Clock']
</script>

<template>
  <div class="stack">
    <SortableList.Root class="sortable-list" :default-value="shortcuts" orientation="grid">
      <SortableList.List class="sortable-list-list" aria-label="Shortcuts">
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
          </SortableList.Item>
        </template>
      </SortableList.List>
    </SortableList.Root>
  </div>
</template>
