<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarMenuItemClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SidebarPrimitive.MenuItem
    data-slot="sidebar-menu-item"
    data-sidebar="menu-item"
    :class="cn(sidebarMenuItemClassName, props.class)"
  >
    <slot />
  </SidebarPrimitive.MenuItem>
</template>
