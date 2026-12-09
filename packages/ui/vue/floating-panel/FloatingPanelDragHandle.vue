<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { FloatingPanel as FloatingPanelPrimitive } from '@hamur/ui-vue/floating-panel'
import { floatingPanelDragHandleClassName } from '../../styles/floating-panel.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <FloatingPanelPrimitive.DragHandle
    data-slot="floating-panel-drag-handle"
    :class="cn(floatingPanelDragHandleClassName, props.class)"
  >
    <slot />
  </FloatingPanelPrimitive.DragHandle>
</template>
