<script setup lang="ts">
import type { HTMLAttributes, Slot } from 'vue'
import { h, useSlots } from 'vue'
import { SortableList as SortableListPrimitive } from '@hamur/ui-vue/sortable-list'
import { sortableListListClassName } from '../../styles/sortable-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const slots = useSlots() as { default?: Slot; item?: Slot }

const element = () =>
  h(
    SortableListPrimitive.List,
    { 'data-slot': 'sortable-list-list', class: cn(sortableListListClassName, props.class) },
    { default: slots.default, item: slots.item },
  )
</script>

<template>
  <component :is="element()" />
</template>
