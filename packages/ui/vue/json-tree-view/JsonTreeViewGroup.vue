<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { JsonTreeView as JsonTreeViewPrimitive } from '@hamur/ui-vue/json-tree-view'
import { jsonTreeViewGroupClassName } from '../../styles/json-tree-view.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <JsonTreeViewPrimitive.Group
    data-slot="json-tree-view-group"
    :class="cn(jsonTreeViewGroupClassName, props.class)"
  />
</template>
