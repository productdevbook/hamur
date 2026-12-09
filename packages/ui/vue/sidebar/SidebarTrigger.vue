<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { h, useAttrs } from 'vue'
import { Collapsible as CollapsiblePrimitive } from '@hamur/ui-vue/collapsible'
import { Dialog as SheetPrimitive } from '@hamur/ui-vue/dialog'
import { sidebarTriggerIconClassName, sidebarTriggerLabelClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'
import { Button, buttonVariants } from '../button'
import { sidebarSheet, useSidebar } from './SidebarProvider.vue'

type ButtonVariants = VariantProps<typeof buttonVariants>

// Toggles the Collapsible on desktop and opens the mobile sheet below the breakpoint. The
// attributes go to the Button item it renders, after its ghost `icon-sm` defaults.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  }>(),
  { variant: 'ghost', size: 'icon-sm' },
)

const attrs = useAttrs()
const sidebar = useSidebar()

// Made while the template renders, so the attributes it carries are the current ones.
const button = () =>
  h(Button, {
    'data-sidebar': 'trigger',
    'data-slot': 'sidebar-trigger',
    variant: props.variant,
    size: props.size,
    class: cn(props.class),
    ...attrs,
  })
</script>

<template>
  <SheetPrimitive.Trigger v-if="sidebar.isMobile" :handle="sidebarSheet" :render="button()">
    <!-- lucide's `PanelLeft`, inline and hidden from assistive technology. -->
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      :class="sidebarTriggerIconClassName"
    >
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M9 3v18" />
    </svg>
    <span :class="sidebarTriggerLabelClassName">Toggle Sidebar</span>
  </SheetPrimitive.Trigger>
  <CollapsiblePrimitive.Trigger v-else :render="button()">
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      :class="sidebarTriggerIconClassName"
    >
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M9 3v18" />
    </svg>
    <span :class="sidebarTriggerLabelClassName">Toggle Sidebar</span>
  </CollapsiblePrimitive.Trigger>
</template>
