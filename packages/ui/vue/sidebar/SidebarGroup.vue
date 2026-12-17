<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarGroupClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SidebarPrimitive.Group
    data-slot="sidebar-group"
    data-sidebar="group"
    :class="cn(sidebarGroupClassName, props.class)"
  >
    <slot />
  </SidebarPrimitive.Group>
</template>
