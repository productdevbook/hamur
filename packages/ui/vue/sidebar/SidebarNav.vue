<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarNavClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SidebarPrimitive.Nav
    data-slot="sidebar-nav"
    data-sidebar="nav"
    :class="cn(sidebarNavClassName, props.class)"
  >
    <slot />
  </SidebarPrimitive.Nav>
</template>
