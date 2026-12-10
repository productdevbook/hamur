<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { menubarLabelClassName } from '../../styles/menubar.ts'
import { cn } from '../../styles/utils.ts'
import { DropdownMenuLabel } from '../dropdown-menu'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DropdownMenuLabel data-slot="menubar-label" :class="cn(menubarLabelClassName, props.class)">
    <slot />
  </DropdownMenuLabel>
</template>
