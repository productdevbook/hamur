<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarSubmenuClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SidebarPrimitive.Submenu
    data-sidebar="submenu"
    :class="cn(sidebarSubmenuClassName, props.class)"
  >
    <slot />
  </SidebarPrimitive.Submenu>
</template>
