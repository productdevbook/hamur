<script setup lang="ts">
import type { HTMLAttributes, VNode } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarMenuSubButtonClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    size?: 'sm' | 'md'
    isActive?: boolean
    render?: VNode
  }>(),
  { size: 'md', isActive: false, render: undefined },
)
</script>

<template>
  <SidebarPrimitive.MenuButton
    data-sidebar="menu-sub-button"
    :data-size="size"
    :active="isActive"
    :render="render"
    :class="cn(sidebarMenuSubButtonClassName, props.class)"
  >
    <slot />
  </SidebarPrimitive.MenuButton>
</template>
