<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Treegrid as TreegridPrimitive } from '@hamur/ui-vue/treegrid'
import { treegridEmptyClassName } from '../../styles/treegrid.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreegridPrimitive.Empty
    data-slot="treegrid-empty"
    :class="cn(treegridEmptyClassName, props.class)"
  >
    <slot />
  </TreegridPrimitive.Empty>
</template>
