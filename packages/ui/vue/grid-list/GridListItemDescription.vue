<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { GridList as GridListPrimitive } from '@hamur/ui-vue/grid-list'
import { gridListItemDescriptionClassName } from '../../styles/grid-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <GridListPrimitive.ItemDescription
    data-slot="grid-list-item-description"
    :class="cn(gridListItemDescriptionClassName, props.class)"
  >
    <slot />
  </GridListPrimitive.ItemDescription>
</template>
