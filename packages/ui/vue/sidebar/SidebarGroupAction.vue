<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarGroupActionClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SidebarPrimitive.GroupAction
    data-slot="sidebar-group-action"
    data-sidebar="group-action"
    :class="cn(sidebarGroupActionClassName, props.class)"
  >
    <slot />
  </SidebarPrimitive.GroupAction>
</template>
