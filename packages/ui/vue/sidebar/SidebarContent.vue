<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarContentClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SidebarPrimitive.Content
    data-slot="sidebar-content"
    data-sidebar="content"
    :class="cn(sidebarContentClassName, props.class)"
  >
    <slot />
  </SidebarPrimitive.Content>
</template>
