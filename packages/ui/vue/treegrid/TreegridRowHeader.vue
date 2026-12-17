<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Treegrid as TreegridPrimitive } from '@hamur/ui-vue/treegrid'
import { treegridRowHeaderClassName } from '../../styles/treegrid.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreegridPrimitive.RowHeader
    data-slot="treegrid-row-header"
    :class="cn(treegridRowHeaderClassName, props.class)"
  >
    <slot />
  </TreegridPrimitive.RowHeader>
</template>
