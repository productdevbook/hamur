<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { menubarTriggerClassName } from '../../styles/menubar.ts'
import { cn } from '../../styles/utils.ts'
import { DropdownMenuTrigger } from '../dropdown-menu'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DropdownMenuTrigger
    data-slot="menubar-trigger"
    :class="cn(menubarTriggerClassName, props.class)"
  >
    <slot />
  </DropdownMenuTrigger>
</template>
