<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { contextMenuShortcutClassName } from '../../styles/context-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <span data-slot="context-menu-shortcut" :class="cn(contextMenuShortcutClassName, props.class)">
    <slot />
  </span>
</template>
