<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { sidebarGroupClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div
    data-slot="sidebar-group"
    data-sidebar="group"
    :class="cn(sidebarGroupClassName, props.class)"
  >
    <slot />
  </div>
</template>
