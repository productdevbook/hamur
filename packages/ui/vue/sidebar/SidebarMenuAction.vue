<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import {
  sidebarMenuActionClassName,
  sidebarMenuActionHoverClassName,
} from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; showOnHover?: boolean }>(),
  {
    showOnHover: false,
  },
)
</script>

<template>
  <SidebarPrimitive.MenuAction
    data-sidebar="menu-action"
    :class="
      cn(sidebarMenuActionClassName, showOnHover && sidebarMenuActionHoverClassName, props.class)
    "
  >
    <slot />
  </SidebarPrimitive.MenuAction>
</template>
