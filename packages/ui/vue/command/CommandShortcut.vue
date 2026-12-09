<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { commandShortcutClassName } from '../../styles/command.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <span data-slot="command-shortcut" :class="cn(commandShortcutClassName, props.class)">
    <slot />
  </span>
</template>
