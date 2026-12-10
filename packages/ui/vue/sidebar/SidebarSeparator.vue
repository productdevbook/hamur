<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { sidebarSeparatorClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'
import { Separator } from '../separator'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <Separator
    data-slot="sidebar-separator"
    data-sidebar="separator"
    :class="cn(sidebarSeparatorClassName, props.class)"
  />
</template>
