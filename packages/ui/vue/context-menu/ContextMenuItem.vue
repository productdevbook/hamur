<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-vue/context-menu'
import { contextMenuItemClassName } from '../../styles/context-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    inset?: boolean
    variant?: 'default' | 'destructive'
  }>(),
  // `undefined`, not Vue's `false` for an absent boolean, so `data-inset` is left out unless set.
  { inset: undefined, variant: 'default' },
)
</script>

<template>
  <ContextMenuPrimitive.Item
    data-slot="context-menu-item"
    :data-inset="inset"
    :data-variant="variant"
    :class="cn(contextMenuItemClassName, props.class)"
  >
    <slot />
  </ContextMenuPrimitive.Item>
</template>
