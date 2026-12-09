<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import {
  sidebarMenuSkeletonClassName,
  sidebarMenuSkeletonIconClassName,
  sidebarMenuSkeletonTextClassName,
} from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'
import { Skeleton } from '../skeleton'

// base-vega draws a random width from 50% to 90% in state; here `--skeleton-width` (in `style`)
// sets it, 70% by default.
const props = withDefaults(defineProps<{ class?: HTMLAttributes['class']; showIcon?: boolean }>(), {
  showIcon: false,
})
</script>

<template>
  <div
    data-slot="sidebar-menu-skeleton"
    data-sidebar="menu-skeleton"
    :class="cn(sidebarMenuSkeletonClassName, props.class)"
  >
    <Skeleton
      v-if="showIcon"
      :class="sidebarMenuSkeletonIconClassName"
      data-sidebar="menu-skeleton-icon"
    />
    <Skeleton :class="sidebarMenuSkeletonTextClassName" data-sidebar="menu-skeleton-text" />
  </div>
</template>
