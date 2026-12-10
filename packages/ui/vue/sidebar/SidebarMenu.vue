<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { sidebarMenuClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ul data-slot="sidebar-menu" data-sidebar="menu" :class="cn(sidebarMenuClassName, props.class)">
    <slot />
  </ul>
</template>
