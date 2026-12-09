<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { sidebarInsetClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <main data-slot="sidebar-inset" :class="cn(sidebarInsetClassName, props.class)">
    <slot />
  </main>
</template>
