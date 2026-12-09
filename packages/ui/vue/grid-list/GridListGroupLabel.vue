<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { GridList as GridListPrimitive } from '@hamur/ui-vue/grid-list'
import { gridListGroupLabelClassName } from '../../styles/grid-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <GridListPrimitive.GroupLabel
    data-slot="grid-list-group-label"
    :class="cn(gridListGroupLabelClassName, props.class)"
  >
    <slot />
  </GridListPrimitive.GroupLabel>
</template>
