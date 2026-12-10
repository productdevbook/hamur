<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { sidebarFooterClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div
    data-slot="sidebar-footer"
    data-sidebar="footer"
    :class="cn(sidebarFooterClassName, props.class)"
  >
    <slot />
  </div>
</template>
