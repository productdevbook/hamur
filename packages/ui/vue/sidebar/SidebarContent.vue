<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { sidebarContentClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div
    data-slot="sidebar-content"
    data-sidebar="content"
    :class="cn(sidebarContentClassName, props.class)"
  >
    <slot />
  </div>
</template>
