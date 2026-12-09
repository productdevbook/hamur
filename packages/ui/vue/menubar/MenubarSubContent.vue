<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { menubarSubContentClassName } from '../../styles/menubar.ts'
import { cn } from '../../styles/utils.ts'
import { DropdownMenuSubContent } from '../dropdown-menu'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DropdownMenuSubContent
    data-slot="menubar-sub-content"
    :class="cn(menubarSubContentClassName, props.class)"
  >
    <slot />
  </DropdownMenuSubContent>
</template>
