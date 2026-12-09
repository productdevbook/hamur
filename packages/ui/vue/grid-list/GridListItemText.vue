<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { GridList as GridListPrimitive } from '@hamur/ui-vue/grid-list'
import { gridListItemTextClassName } from '../../styles/grid-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <GridListPrimitive.ItemText
    data-slot="grid-list-item-text"
    :class="cn(gridListItemTextClassName, props.class)"
  >
    <slot />
  </GridListPrimitive.ItemText>
</template>
