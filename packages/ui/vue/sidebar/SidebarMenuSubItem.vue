<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { sidebarMenuSubItemClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <li
    data-slot="sidebar-menu-sub-item"
    data-sidebar="menu-sub-item"
    :class="cn(sidebarMenuSubItemClassName, props.class)"
  >
    <slot />
  </li>
</template>
