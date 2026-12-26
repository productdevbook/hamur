<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarSwipeAreaClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SidebarPrimitive.SwipeArea
    data-slot="sidebar-swipe-area"
    :class="cn(sidebarSwipeAreaClassName, props.class)"
  >
    <slot />
  </SidebarPrimitive.SwipeArea>
</template>
