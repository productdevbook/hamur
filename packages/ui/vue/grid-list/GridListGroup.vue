<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { GridList as GridListPrimitive } from '@hamur/ui-vue/grid-list'
import { gridListGroupClassName } from '../../styles/grid-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <GridListPrimitive.Group
    data-slot="grid-list-group"
    :class="cn(gridListGroupClassName, props.class)"
  >
    <slot />
  </GridListPrimitive.Group>
</template>
