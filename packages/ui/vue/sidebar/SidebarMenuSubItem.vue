<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarMenuSubItemClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SidebarPrimitive.MenuItem
    data-sidebar="menu-sub-item"
    :class="cn(sidebarMenuSubItemClassName, props.class)"
  >
    <slot />
  </SidebarPrimitive.MenuItem>
</template>
