<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { Component, HTMLAttributes } from 'vue'
import { h, useAttrs, useSlots } from 'vue'
import { useRender } from '@hamur/ui-vue/use-render'
import { sidebarMenuButtonVariants } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'
import { Tooltip, TooltipContent, TooltipTrigger } from '../tooltip'
import { useSidebar } from './SidebarProvider.vue'

type Variants = VariantProps<typeof sidebarMenuButtonVariants>

defineOptions({ inheritAttrs: false })

// With `tooltip` (a text, or a component rendered as the content, as in shadcn-vue), the button is
// a Tooltip's trigger whose popup is hidden unless the sidebar is collapsed on desktop, as in
// base-vega.
const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: Variants['variant']
    size?: Variants['size']
    isActive?: boolean
    tooltip?: string | Component
    render?: useRender.RenderProp<{
      slot: string
      sidebar: string
      size: Variants['size']
      active: boolean
    }>
  }>(),
  { variant: 'default', size: 'default', isActive: false, tooltip: undefined, render: undefined },
)

const attrs = useAttrs()
const slots = useSlots()
const sidebar = useSidebar()

// Called while the template renders, as `useRender` must be; the state gives `data-slot`,
// `data-sidebar`, `data-size` and `data-active`.
const element = () =>
  useRender({
    defaultTagName: 'button',
    props: {
      ...attrs,
      class: cn(
        sidebarMenuButtonVariants({ variant: props.variant, size: props.size }),
        props.class,
      ),
    },
    render: !props.tooltip ? props.render : h(TooltipTrigger, { render: props.render }),
    state: {
      slot: 'sidebar-menu-button',
      sidebar: 'menu-button',
      size: props.size,
      active: props.isActive,
    },
    children: slots.default,
  })
</script>

<template>
  <component :is="element()" v-if="!tooltip" />
  <Tooltip v-else>
    <component :is="element()" />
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
