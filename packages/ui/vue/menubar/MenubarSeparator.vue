<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { menubarSeparatorClassName } from '../../styles/menubar.ts'
import { cn } from '../../styles/utils.ts'
import { DropdownMenuSeparator } from '../dropdown-menu'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DropdownMenuSeparator
    data-slot="menubar-separator"
    :class="cn(menubarSeparatorClassName, props.class)"
  />
</template>
