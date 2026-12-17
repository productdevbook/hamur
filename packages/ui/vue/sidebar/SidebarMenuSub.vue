<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarMenuSubClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SidebarPrimitive.Menu
    data-slot="sidebar-menu-sub"
    data-sidebar="menu-sub"
    :class="cn(sidebarMenuSubClassName, props.class)"
  >
    <slot />
  </SidebarPrimitive.Menu>
</template>
