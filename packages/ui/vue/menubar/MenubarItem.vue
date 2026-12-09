<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { menubarItemClassName } from '../../styles/menubar.ts'
import { cn } from '../../styles/utils.ts'
import { DropdownMenuItem } from '../dropdown-menu'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DropdownMenuItem data-slot="menubar-item" :class="cn(menubarItemClassName, props.class)">
    <slot />
  </DropdownMenuItem>
</template>
