<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { sidebarMenuBadgeClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div
    data-slot="sidebar-menu-badge"
    data-sidebar="menu-badge"
    :class="cn(sidebarMenuBadgeClassName, props.class)"
  >
    <slot />
  </div>
</template>
