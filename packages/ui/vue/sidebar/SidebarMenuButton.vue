<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { Component, HTMLAttributes, VNode } from 'vue'
import { h } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarMenuButtonVariants } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'
import { Tooltip, TooltipContent, TooltipTrigger } from '../tooltip'
import { useSidebar } from './SidebarProvider.vue'

type Variants = VariantProps<typeof sidebarMenuButtonVariants>

// The part keeps the headless `data-slot` (`sidebar-menu-item-button`): the Nav's arrow keys and
// the focus moves find the items by it. `data-sidebar="menu-button"` is base-vega's name. With
// `tooltip` (a text, or a component rendered as the content), the button is a Tooltip's trigger
// whose popup is hidden unless the sidebar is collapsed to its rail.
const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: Variants['variant']
    size?: Variants['size']
    isActive?: boolean
    tooltip?: string | Component
    render?: VNode
  }>(),
  { variant: 'default', size: 'default', isActive: false, tooltip: undefined, render: undefined },
)

const sidebar = useSidebar()

const element = () => props.render ?? h('button', { type: 'button' })
const trigger = () => h(TooltipTrigger, { render: props.render })
</script>

<template>
  <SidebarPrimitive.MenuButton
    v-if="!tooltip"
    data-sidebar="menu-button"
    :data-size="size"
    :active="isActive"
    :render="element()"
    :class="cn(sidebarMenuButtonVariants({ variant, size }), props.class)"
  >
    <slot />
  </SidebarPrimitive.MenuButton>
  <Tooltip v-else>
    <SidebarPrimitive.MenuButton
      data-sidebar="menu-button"
      :data-size="size"
      :active="isActive"
      :render="trigger()"
      :class="cn(sidebarMenuButtonVariants({ variant, size }), props.class)"
    >
      <slot />
    </SidebarPrimitive.MenuButton>
    <TooltipContent
      side="right"
      align="center"
      :hidden="sidebar.state !== 'collapsed' || sidebar.isMobile"
    >
      <template v-if="typeof tooltip === 'string'">{{ tooltip }}</template>
      <component :is="tooltip" v-else />
    </TooltipContent>
  </Tooltip>
</template>
