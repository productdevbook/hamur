<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-vue/context-menu'
import { contextMenuLabelClassName } from '../../styles/context-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(defineProps<{ class?: HTMLAttributes['class']; inset?: boolean }>(), {
  // `undefined`, not Vue's `false` for an absent boolean, so `data-inset` is left out unless set.
  inset: undefined,
})
</script>

<template>
  <ContextMenuPrimitive.GroupLabel
    data-slot="context-menu-label"
    :data-inset="inset"
    :class="cn(contextMenuLabelClassName, props.class)"
  >
    <slot />
  </ContextMenuPrimitive.GroupLabel>
</template>
