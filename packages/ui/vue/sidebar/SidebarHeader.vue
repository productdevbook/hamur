<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarHeaderClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SidebarPrimitive.Header
    data-slot="sidebar-header"
    data-sidebar="header"
    :class="cn(sidebarHeaderClassName, props.class)"
  >
    <slot />
  </SidebarPrimitive.Header>
</template>
