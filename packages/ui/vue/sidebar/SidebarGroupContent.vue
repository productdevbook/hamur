<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarGroupContentClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SidebarPrimitive.GroupContent
    data-slot="sidebar-group-content"
    data-sidebar="group-content"
    :class="cn(sidebarGroupContentClassName, props.class)"
  >
    <slot />
  </SidebarPrimitive.GroupContent>
</template>
