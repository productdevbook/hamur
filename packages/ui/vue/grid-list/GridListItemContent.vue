<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { GridList as GridListPrimitive } from '@hamur/ui-vue/grid-list'
import { gridListItemContentClassName } from '../../styles/grid-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <GridListPrimitive.ItemContent
    data-slot="grid-list-item-content"
    :class="cn(gridListItemContentClassName, props.class)"
  >
    <slot />
  </GridListPrimitive.ItemContent>
</template>
