<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-vue/context-menu'
import { contextMenuSeparatorClassName } from '../../styles/context-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ContextMenuPrimitive.Separator
    data-slot="context-menu-separator"
    :class="cn(contextMenuSeparatorClassName, props.class)"
  />
</template>
