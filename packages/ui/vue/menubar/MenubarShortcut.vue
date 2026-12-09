<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { menubarShortcutClassName } from '../../styles/menubar.ts'
import { cn } from '../../styles/utils.ts'
import { DropdownMenuShortcut } from '../dropdown-menu'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DropdownMenuShortcut
    data-slot="menubar-shortcut"
    :class="cn(menubarShortcutClassName, props.class)"
  >
    <slot />
  </DropdownMenuShortcut>
</template>
