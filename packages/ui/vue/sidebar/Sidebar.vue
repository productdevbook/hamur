<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import {
  sidebarClassName,
  sidebarContainerClassName,
  sidebarContainerFloatingClassName,
  sidebarContainerSidebarClassName,
  sidebarDesktopClassName,
  sidebarGapClassName,
  sidebarGapFloatingClassName,
  sidebarGapSidebarClassName,
  sidebarInnerClassName,
  sidebarMobileClassName,
  sidebarMobileHeaderClassName,
  sidebarMobileInnerClassName,
} from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../sheet'
import { sidebarSheet, useSidebar } from './SidebarProvider.vue'

const SIDEBAR_WIDTH_MOBILE = '18rem'

// The attributes go to the container on desktop and to the column with `collapsible="none"`; the
// mobile sheet takes `side` and `dir` only, as in shadcn's.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    side?: 'left' | 'right'
    variant?: 'sidebar' | 'floating' | 'inset'
    collapsible?: 'offcanvas' | 'icon' | 'none'
    dir?: string
  }>(),
  { side: 'left', variant: 'sidebar', collapsible: 'offcanvas', dir: undefined },
)

const sidebar = useSidebar()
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
  <Sheet v-else-if="sidebar.isMobile" :handle="sidebarSheet">
    <SheetContent
      :dir="dir"
      data-sidebar="sidebar"
      data-slot="sidebar"
      data-mobile="true"
      :class="sidebarMobileClassName"
      :style="{ '--sidebar-width': SIDEBAR_WIDTH_MOBILE }"
      :side="side"
    >
      <SheetHeader :class="sidebarMobileHeaderClassName">
        <SheetTitle>Sidebar</SheetTitle>
        <SheetDescription>Displays the mobile sidebar.</SheetDescription>
      </SheetHeader>
      <div :class="sidebarMobileInnerClassName">
        <slot />
      </div>
    </SheetContent>
  </Sheet>
  <div
    v-else
    :class="sidebarDesktopClassName"
    :data-state="sidebar.state"
    :data-collapsible="sidebar.state === 'collapsed' ? collapsible : ''"
    :data-variant="variant"
    :data-side="side"
    data-slot="sidebar"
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
      :data-side="side"
      v-bind="$attrs"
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
    </div>
  </div>
</template>
