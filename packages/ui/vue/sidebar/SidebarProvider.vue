<script lang="ts">
import type { InjectionKey } from 'vue'
import { defineComponent, h, inject, provide } from 'vue'

// shadcn's SidebarProvider keeps `open` and `openMobile` in state, writes a cookie, listens for ⌘B
// and runs a media query. Here the headless Sidebar owns all of it: the provider is its Root
// (`open`, `drawer-open`, `drawer-query`, `shortcut`, `storage-key`, `width` and the rest fall
// through), `Sidebar` its Panel, `SidebarTrigger` and `SidebarRail` its Triggers, and
// `useSidebar` reads the Root's state.

export interface SidebarContextProps {
  readonly state: 'expanded' | 'collapsed'
  readonly open: boolean
  readonly openMobile: boolean
  readonly isMobile: boolean
}

const SidebarKey: InjectionKey<SidebarContextProps> = Symbol('SidebarContext')

export function useSidebar(): SidebarContextProps {
  const context = inject(SidebarKey, null)
  if (!context) {
    throw new Error(
      'Base UI: useSidebar must be used within a SidebarProvider. ' +
        'The sidebar parts read their state from it. ' +
        'Wrap the sidebar and its trigger in <SidebarProvider>.',
    )
  }
  return context
}

// The wrapper `<div>` the Root renders: it puts the Root's state into the context. The context's
// getters read the props, so a part reading them while rendering follows them.
const SidebarWrapper = defineComponent({
  name: 'SidebarWrapper',
  props: {
    open: { type: Boolean, required: true },
    drawer: { type: Boolean, required: true },
  },
  setup(props, { slots }) {
    provide(SidebarKey, {
      get state() {
        return !props.drawer && !props.open ? 'collapsed' : 'expanded'
      },
      get open() {
        return !props.drawer && props.open
      },
      get openMobile() {
        return props.drawer && props.open
      },
      get isMobile() {
        return props.drawer
      },
    })
    return () => h('div', null, slots.default?.())
  },
})
</script>

<script setup lang="ts">
import type { HTMLAttributes, VNode } from 'vue'
import { Sidebar as SidebarPrimitive } from '@hamur/ui-vue/sidebar'
import { sidebarWrapperClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const SIDEBAR_WIDTH_ICON = '3rem'

// `side` and `collapsible` map on the Root's `side` (`left` is `start`) and `collapsedTo` (`icon` is
// `rail`). `open`, `v-model:open`, `@open-change` and `style` (after the icon width) fall through to the Root.
const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    side?: 'left' | 'right' | 'start' | 'end'
    collapsible?: 'offcanvas' | 'icon'
    labels?: Record<string, string>
  }>(),
  { side: 'left', collapsible: 'offcanvas', labels: undefined },
)

const wrapper = (
  wrapperProps: Record<string, unknown>,
  state: { open: boolean; drawer: boolean },
): VNode => h(SidebarWrapper, { ...wrapperProps, open: state.open, drawer: state.drawer })
</script>

<template>
  <SidebarPrimitive.Root
    data-slot="sidebar-wrapper"
    :side="side === 'right' || side === 'end' ? 'end' : 'start'"
    :collapsed-to="collapsible === 'icon' ? 'rail' : 'hidden'"
    :labels="{ trigger: 'Toggle Sidebar', ...labels }"
    :style="{ '--sidebar-width-icon': SIDEBAR_WIDTH_ICON }"
    :class="cn(sidebarWrapperClassName, props.class)"
    :render="wrapper"
  >
    <slot />
  </SidebarPrimitive.Root>
</template>
