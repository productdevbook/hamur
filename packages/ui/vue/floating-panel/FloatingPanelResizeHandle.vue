<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { FloatingPanel as FloatingPanelPrimitive } from '@hamur/ui-vue/floating-panel'
import type { FloatingPanelResizeHandlePosition } from '@hamur/ui-vue/floating-panel'
import {
  floatingPanelResizeHandleClassName,
  floatingPanelResizeHandleGripClassName,
} from '../../styles/floating-panel.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{
  class?: HTMLAttributes['class']
  position: FloatingPanelResizeHandlePosition
}>()
</script>

<template>
  <FloatingPanelPrimitive.ResizeHandle
    :position="position"
    data-slot="floating-panel-resize-handle"
    :class="cn(floatingPanelResizeHandleClassName, props.class)"
  >
    <slot>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        :class="floatingPanelResizeHandleGripClassName"
      >
        <path d="M21 13 13 21" />
        <path d="M21 19 19 21" />
      </svg>
    </slot>
  </FloatingPanelPrimitive.ResizeHandle>
</template>
