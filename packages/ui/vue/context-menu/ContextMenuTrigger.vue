<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-vue/context-menu'
import { contextMenuTriggerClassName } from '../../styles/context-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ContextMenuPrimitive.Trigger
    data-slot="context-menu-trigger"
    :class="cn(contextMenuTriggerClassName, props.class)"
  >
    <slot />
  </ContextMenuPrimitive.Trigger>
</template>
