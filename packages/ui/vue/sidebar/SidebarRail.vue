<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { h, useAttrs } from 'vue'
import { Collapsible as CollapsiblePrimitive } from '@hamur/ui-vue/collapsible'
import { Dialog as SheetPrimitive } from '@hamur/ui-vue/dialog'
import { sidebarRailClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'
import { sidebarSheet, useSidebar } from './SidebarProvider.vue'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const attrs = useAttrs()
const sidebar = useSidebar()

// Made while the template renders, so the attributes it carries are the current ones.
const rail = () =>
  h('button', {
    'data-sidebar': 'rail',
    'data-slot': 'sidebar-rail',
    'aria-label': 'Toggle Sidebar',
    tabindex: -1,
    title: 'Toggle Sidebar',
    class: cn(sidebarRailClassName, props.class),
    ...attrs,
  })
</script>

<template>
  <SheetPrimitive.Trigger v-if="sidebar.isMobile" :handle="sidebarSheet" :render="rail()" />
  <CollapsiblePrimitive.Trigger v-else :render="rail()" />
</template>
