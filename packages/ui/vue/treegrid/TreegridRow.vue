<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Treegrid as TreegridPrimitive } from '@hamur/ui-vue/treegrid'
import { treegridRowClassName } from '../../styles/treegrid.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreegridPrimitive.Row data-slot="treegrid-row" :class="cn(treegridRowClassName, props.class)">
    <slot />
  </TreegridPrimitive.Row>
</template>
