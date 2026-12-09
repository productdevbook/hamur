<script lang="ts">
import type { InjectionKey } from 'vue'
import { defineComponent, h, inject, provide } from 'vue'
import { Dialog as SheetPrimitive } from '@hamur/ui-vue/dialog'

// shadcn's SidebarProvider keeps `open` and `openMobile` in state, writes a cookie, listens for ⌘B
// and runs a media query. Here the state lives in the parts the sidebar composes, as in React: the
// desktop sidebar's open state is a Base UI Collapsible (the provider is its root, `SidebarTrigger`
// and `SidebarRail` its triggers), the mobile sheet's is a Base UI Dialog (the Sheet item) whose
// triggers reach it through a handle, and `isMobile` is Base UI's `useMediaQuery`. The cookie and
// the shortcut are left to the app.

export interface SidebarContextProps {
  readonly state: 'expanded' | 'collapsed'
  readonly open: boolean
  readonly isMobile: boolean
}

const SidebarKey: InjectionKey<SidebarContextProps> = Symbol('SidebarContext')

/**
 * The mobile sheet's Base UI handle, module-level as toast's manager: `SidebarTrigger` and
 * `SidebarRail` open the sheet that `Sidebar` renders below the breakpoint, wherever they are.
 */
export const sidebarSheet = SheetPrimitive.createHandle()

/** shadcn's context, read from the Collapsible's state and the media query; no state of its own. */
export function useSidebar(): SidebarContextProps {
  const context = inject(SidebarKey, null)
  if (!context) {
    throw new Error(
      'Base UI: useSidebar must be used within a SidebarProvider. ' +
        'The sidebar parts read their open state from it. ' +
        'Wrap the sidebar and its trigger in <SidebarProvider>.',
    )
  }
  return context
}

// The wrapper `<div>` the Collapsible root renders: it puts the root's `open` (from its render
// state) and `isMobile` into the context, as React's render function does with its provider. The
// context's getters read the props, so a part reading them while rendering follows them.
const SidebarWrapper = defineComponent({
  name: 'SidebarWrapper',
  props: {
    open: { type: Boolean, required: true },
    isMobile: { type: Boolean, required: true },
  },
  setup(props, { slots }) {
    provide(SidebarKey, {
      get state() {
        return props.open ? 'expanded' : 'collapsed'
      },
      get open() {
        return props.open
      },
      get isMobile() {
        return props.isMobile
      },
    })
    return () => h('div', null, slots.default?.())
  },
})
</script>

<script setup lang="ts">
import type { HTMLAttributes, VNode } from 'vue'
import { Collapsible as CollapsiblePrimitive } from '@hamur/ui-vue/collapsible'
import { useMediaQuery } from '@hamur/ui-vue/unstable-use-media-query'
import { sidebarWrapperClassName } from '../../styles/sidebar.ts'
import { cn } from '../../styles/utils.ts'

const SIDEBAR_WIDTH = '16rem'
const SIDEBAR_WIDTH_ICON = '3rem'
// shadcn's `use-mobile` breakpoint: below 768px.
const SIDEBAR_MOBILE_QUERY = '(max-width: 767px)'

// `open`, `disabled`, `v-model:open`, `@open-change` and `style` (after the width variables) fall
// through to the Collapsible root.
const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; defaultOpen?: boolean }>(),
  { defaultOpen: true },
)

const isMobile = useMediaQuery(SIDEBAR_MOBILE_QUERY, {})

const wrapper = (wrapperProps: Record<string, unknown>, state: { open: boolean }): VNode =>
  h(SidebarWrapper, { ...wrapperProps, open: state.open, isMobile: isMobile.value })
</script>

<template>
  <CollapsiblePrimitive.Root
    data-slot="sidebar-wrapper"
    :default-open="defaultOpen"
    :style="{ '--sidebar-width': SIDEBAR_WIDTH, '--sidebar-width-icon': SIDEBAR_WIDTH_ICON }"
    :class="cn(sidebarWrapperClassName, props.class)"
    :render="wrapper"
  >
    <slot />
  </CollapsiblePrimitive.Root>
</template>
