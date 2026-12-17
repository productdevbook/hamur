<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Treegrid as TreegridPrimitive } from '@hamur/ui-vue/treegrid'
import { treegridHeaderClassName } from '../../styles/treegrid.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreegridPrimitive.Header
    data-slot="treegrid-header"
    :class="cn(treegridHeaderClassName, props.class)"
  >
    <slot />
  </TreegridPrimitive.Header>
</template>
