<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SortableList as SortableListPrimitive } from '@hamur/ui-vue/sortable-list'
import { sortableListItemClassName } from '../../styles/sortable-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; value: unknown }>()
</script>

<template>
  <SortableListPrimitive.Item
    :value="value"
    data-slot="sortable-list-item"
    :class="cn(sortableListItemClassName, props.class)"
  >
    <slot />
  </SortableListPrimitive.Item>
</template>
