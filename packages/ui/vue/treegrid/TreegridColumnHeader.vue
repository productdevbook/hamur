<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Treegrid as TreegridPrimitive } from '@hamur/ui-vue/treegrid'
import { treegridColumnHeaderClassName } from '../../styles/treegrid.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreegridPrimitive.ColumnHeader
    data-slot="treegrid-column-header"
    :class="cn(treegridColumnHeaderClassName, props.class)"
  >
    <slot />
  </TreegridPrimitive.ColumnHeader>
</template>
