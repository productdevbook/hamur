<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { sidebarInputClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'
import { Input } from '../input'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <Input
    data-slot="sidebar-input"
    data-sidebar="input"
    :class="cn(sidebarInputClassName, props.class)"
  />
</template>
