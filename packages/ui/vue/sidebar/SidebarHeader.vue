<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { sidebarHeaderClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div
    data-slot="sidebar-header"
    data-sidebar="header"
    :class="cn(sidebarHeaderClassName, props.class)"
  >
    <slot />
  </div>
</template>
