<script setup lang="ts">
import { SortableList } from '@hamur/ui-vue/sortable-list'

const drinks = ['Espresso', 'Americano', 'Flat white', 'Cortado']
</script>

<template>
  <div class="stack">
    <SortableList.Root class="sortable-list" :default-value="drinks">
      <SortableList.List class="sortable-list-list" aria-label="Drinks">
        <template #item="item">
          <SortableList.Item :key="item" class="sortable-list-item" :value="item">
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
  </div>
</template>
