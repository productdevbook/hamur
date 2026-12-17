<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarGroupLabelClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SidebarPrimitive.GroupLabel
    data-slot="sidebar-group-label"
    data-sidebar="group-label"
    :class="cn(sidebarGroupLabelClassName, props.class)"
  >
    <slot />
  </SidebarPrimitive.GroupLabel>
</template>
