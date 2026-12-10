<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { dropdownMenuShortcutClassName } from '../../styles/dropdown-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <span data-slot="dropdown-menu-shortcut" :class="cn(dropdownMenuShortcutClassName, props.class)">
    <slot />
  </span>
</template>
