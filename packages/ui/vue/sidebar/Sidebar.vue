<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import {
  sidebarClassName,
  sidebarCloseClassName,
  sidebarContainerClassName,
  sidebarContainerFloatingClassName,
  sidebarContainerSidebarClassName,
  sidebarGapClassName,
  sidebarGapFloatingClassName,
  sidebarGapSidebarClassName,
  sidebarInnerClassName,
  sidebarPanelClassName,
} from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

// The attributes go to the Panel, `class` to the container. `collapsible="none"` is the plain
// column; `side` and `collapsible` (`offcanvas` or `icon`) are the provider's, since the Root decides
// what a closed sidebar shows.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: 'sidebar' | 'floating' | 'inset'
    collapsible?: 'none'
  }>(),
  { variant: 'sidebar', collapsible: undefined },
)
</script>

<template>
  <div
    v-if="collapsible === 'none'"
    data-slot="sidebar"
    v-bind="$attrs"
    :class="cn(sidebarClassName, props.class)"
  >
    <slot />
  </div>
  <SidebarPrimitive.Panel
    v-else
    data-slot="sidebar-panel"
    :data-variant="variant"
    :class="sidebarPanelClassName"
    v-bind="$attrs"
  >
    <!-- This is what handles the sidebar gap on desktop -->
    <div
      data-slot="sidebar-gap"
      :class="
        cn(
          sidebarGapClassName,
          variant === 'floating' || variant === 'inset'
            ? sidebarGapFloatingClassName
            : sidebarGapSidebarClassName,
        )
      "
    />
    <div
      data-slot="sidebar-container"
      :class="
        cn(
          sidebarContainerClassName,
          variant === 'floating' || variant === 'inset'
            ? sidebarContainerFloatingClassName
            : sidebarContainerSidebarClassName,
          props.class,
        )
      "
    >
      <div data-sidebar="sidebar" data-slot="sidebar-inner" :class="sidebarInnerClassName">
        <slot />
      </div>
      <SidebarPrimitive.Close data-slot="sidebar-close" :class="sidebarCloseClassName">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
      </SidebarPrimitive.Close>
    </div>
  </SidebarPrimitive.Panel>
</template>
