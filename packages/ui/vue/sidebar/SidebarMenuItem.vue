<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { sidebarMenuItemClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <li
    data-slot="sidebar-menu-item"
    data-sidebar="menu-item"
    :class="cn(sidebarMenuItemClassName, props.class)"
  >
    <slot />
  </li>
</template>
