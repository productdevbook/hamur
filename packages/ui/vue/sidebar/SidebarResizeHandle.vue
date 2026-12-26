<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarResizeHandleClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SidebarPrimitive.ResizeHandle
    data-slot="sidebar-resize-handle"
    :class="cn(sidebarResizeHandleClassName, props.class)"
  >
    <slot />
  </SidebarPrimitive.ResizeHandle>
</template>
