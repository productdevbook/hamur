<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-vue/context-menu'
import { contextMenuItemClassName } from '../../styles/context-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ContextMenuPrimitive.LinkItem
    data-slot="context-menu-link-item"
    :class="cn(contextMenuItemClassName, props.class)"
  >
    <slot />
  </ContextMenuPrimitive.LinkItem>
</template>
