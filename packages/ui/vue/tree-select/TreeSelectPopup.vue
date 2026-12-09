<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TreeSelect as TreeSelectPrimitive } from '@hamur/ui-vue/tree-select'
import { treeSelectPopupClassName } from '../../styles/tree-select.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreeSelectPrimitive.Popup
    data-slot="tree-select-popup"
    :class="cn(treeSelectPopupClassName, props.class)"
  >
    <slot />
  </TreeSelectPrimitive.Popup>
</template>
