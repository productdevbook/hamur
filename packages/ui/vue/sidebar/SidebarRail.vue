<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarRailClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

// A second Trigger on the sidebar's edge. In an `offcanvas` sidebar the closed Panel is inert, so
// the rail can only collapse it; put a `SidebarTrigger` outside to open it again.
defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()

// Made while the template renders, so the attributes it carries are the current ones.
const rail = () =>
  h('button', {
    'data-sidebar': 'rail',
    'data-slot': 'sidebar-rail',
    tabindex: -1,
    title: 'Toggle Sidebar',
    class: cn(sidebarRailClassName, props.class),
    ...attrs,
  })
</script>

<template>
  <SidebarPrimitive.Trigger data-slot="sidebar-rail" :render="rail()" />
</template>
