<script setup lang="ts">
import {
  SortableList,
  SortableListHandle,
  SortableListItem,
  SortableListList,
  SortableListMoveButton,
} from '@/components/ui/sortable-list'

const fruits = ['Apples', 'Bananas', 'Cherries', 'Dates', 'Elderberries']
</script>

<template>
  <SortableList class="w-64" :default-value="fruits">
    <SortableListList aria-label="Fruits">
      <template #item="fruit">
        <SortableListItem :key="fruit" :value="fruit">
          <SortableListHandle />
          <span class="flex-1 text-sm">{{ fruit }}</span>
          <SortableListMoveButton to="previous" />
          <SortableListMoveButton to="next" />
        </SortableListItem>
      </template>
    </SortableListList>
  </SortableList>
</template>
