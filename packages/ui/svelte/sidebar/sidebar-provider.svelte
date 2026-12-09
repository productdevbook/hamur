<script lang="ts">
  import {
    Collapsible as CollapsiblePrimitive,
    type CollapsibleRootProps,
  } from '@hamur/ui-svelte/collapsible'
  import { useMediaQuery } from '@hamur/ui-svelte/unstable-use-media-query'
  import type { ClassValue } from 'svelte/elements'
  import { sidebarWrapperClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'
  import SidebarContext, {
    SIDEBAR_MOBILE_QUERY,
    SIDEBAR_WIDTH,
    SIDEBAR_WIDTH_ICON,
  } from './sidebar-context.svelte'

  // shadcn's SidebarProvider keeps `open` and `openMobile` in state, writes a cookie, listens for
  // ⌘B and runs a media query. Here the state lives in the parts the sidebar composes
  // (10 · As built, BN-324): the desktop open state is a Base UI Collapsible (this is its root,
  // `SidebarTrigger` and `SidebarRail` its triggers), the mobile sheet's is a Base UI Dialog (the
  // Sheet item) whose triggers reach it through a handle, and `isMobile` is Base UI's
  // `useMediaQuery`. The root's `render` snippet hands its `open` to the internal
  // `SidebarContext`. The cookie and the shortcut are left to the app.
  let {
    ref = $bindable(null),
    defaultOpen = true,
    class: className,
    style,
    children,
    ...restProps
  }: CollapsibleRootProps & { class?: ClassValue; style?: string } = $props()

  const isMobile = useMediaQuery(SIDEBAR_MOBILE_QUERY, {})
</script>

<CollapsiblePrimitive.Root
  bind:ref
  data-slot="sidebar-wrapper"
  {defaultOpen}
  style={`--sidebar-width: ${SIDEBAR_WIDTH}; --sidebar-width-icon: ${SIDEBAR_WIDTH_ICON};${style ? ` ${style}` : ''}`}
  class={cn(sidebarWrapperClassName, className)}
  {...restProps}
>
  {#snippet render(props, { open })}
    <SidebarContext {open} isMobile={isMobile.value}>
      <div {...props}>{@render props.children?.()}</div>
    </SidebarContext>
  {/snippet}
  {@render children?.()}
</CollapsiblePrimitive.Root>
