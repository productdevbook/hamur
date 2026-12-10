<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { ContextMenu as ContextMenuPrimitive } from '@hamur/ui-vue/context-menu'
import {
  contextMenuCheckboxItemClassName,
  contextMenuItemIndicatorClassName,
} from '../../styles/context-menu.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(defineProps<{ class?: HTMLAttributes['class']; inset?: boolean }>(), {
  inset: undefined,
})
</script>

<template>
  <ContextMenuPrimitive.CheckboxItem
    data-slot="context-menu-checkbox-item"
    :data-inset="inset"
    :class="cn(contextMenuCheckboxItemClassName, props.class)"
  >
    <span :class="contextMenuItemIndicatorClassName">
      <ContextMenuPrimitive.CheckboxItemIndicator>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M20 6 9 17l-5-5" />
        </svg>
      </ContextMenuPrimitive.CheckboxItemIndicator>
    </span>
    <slot />
  </ContextMenuPrimitive.CheckboxItem>
</template>
