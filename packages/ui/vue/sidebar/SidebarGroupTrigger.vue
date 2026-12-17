<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarGroupTriggerClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SidebarPrimitive.GroupTrigger
    data-sidebar="group-trigger"
    :class="cn(sidebarGroupTriggerClassName, props.class)"
  >
    <slot />
  </SidebarPrimitive.GroupTrigger>
</template>
