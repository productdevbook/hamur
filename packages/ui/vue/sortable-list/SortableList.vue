<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SortableList as SortableListPrimitive } from '@hamur/ui-vue/sortable-list'
import { sortableListClassName } from '../../styles/sortable-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SortableListPrimitive.Root
    data-slot="sortable-list"
    :class="cn(sortableListClassName, props.class)"
  >
    <slot />
  </SortableListPrimitive.Root>
</template>
