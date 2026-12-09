<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-vue/context-menu'
import {
  contextMenuSubTriggerClassName,
  contextMenuSubTriggerIconClassName,
} from '../../styles/context-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(defineProps<{ class?: HTMLAttributes['class']; inset?: boolean }>(), {
  inset: undefined,
})
</script>

<template>
  <ContextMenuPrimitive.SubmenuTrigger
    data-slot="context-menu-sub-trigger"
    :data-inset="inset"
    :class="cn(contextMenuSubTriggerClassName, props.class)"
  >
    <slot />
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      :class="contextMenuSubTriggerIconClassName"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  </ContextMenuPrimitive.SubmenuTrigger>
</template>
