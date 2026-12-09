<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { menubarSubTriggerClassName } from '../../styles/menubar.ts'
import { cn } from '../../styles/utils.ts'
import { DropdownMenuSubTrigger } from '../dropdown-menu'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DropdownMenuSubTrigger
    data-slot="menubar-sub-trigger"
    :class="cn(menubarSubTriggerClassName, props.class)"
  >
    <slot />
  </DropdownMenuSubTrigger>
</template>
