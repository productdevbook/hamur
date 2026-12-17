<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarMenuBadgeClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SidebarPrimitive.MenuBadge
    data-slot="sidebar-menu-badge"
    data-sidebar="menu-badge"
    :class="cn(sidebarMenuBadgeClassName, props.class)"
  >
    <slot />
  </SidebarPrimitive.MenuBadge>
</template>
