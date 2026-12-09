<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { GridList as GridListPrimitive } from '@hamur/ui-vue/grid-list'
import { gridListEmptyClassName } from '../../styles/grid-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <GridListPrimitive.Empty
    data-slot="grid-list-empty"
    :class="cn(gridListEmptyClassName, props.class)"
  >
    <slot />
  </GridListPrimitive.Empty>
</template>
