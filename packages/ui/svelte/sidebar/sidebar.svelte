<script lang="ts">
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarPanelProps } from '@hamur/ui-svelte/sidebar'
  import type { HTMLAttributes } from 'svelte/elements'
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
  // column; `side` and `collapsible` (`offcanvas` or `icon`) are the provider's, since the Root
  // decides what a closed sidebar shows.
  let {
    ref = $bindable(null),
    variant = 'sidebar',
    collapsible,
    class: className,
    children,
    ...restProps
  }: SidebarPanelProps & {
      ref?: HTMLElement | null
      class?: HTMLAttributes<HTMLDivElement>['class']
      variant?: 'sidebar' | 'floating' | 'inset'
      collapsible?: 'none'
    } = $props()

  const floating = $derived(variant === 'floating' || variant === 'inset')
</script>

{#if collapsible === 'none'}
  <div
    bind:this={ref}
    data-slot="sidebar"
    class={cn(sidebarClassName, className)}
    {...restProps as HTMLAttributes<HTMLDivElement>}
  >
    {@render children?.()}
  </div>
{:else}
  <SidebarPrimitive.Panel
    bind:ref
    data-slot="sidebar-panel"
    data-variant={variant}
    class={sidebarPanelClassName}
    {...restProps}
  >
    <!-- This is what handles the sidebar gap on desktop -->
    <div
      data-slot="sidebar-gap"
      class={cn(
        sidebarGapClassName,
        floating ? sidebarGapFloatingClassName : sidebarGapSidebarClassName,
      )}
    ></div>
    <div
      data-slot="sidebar-container"
      class={cn(
        sidebarContainerClassName,
        floating ? sidebarContainerFloatingClassName : sidebarContainerSidebarClassName,
        className,
      )}
    >
      <div data-sidebar="sidebar" data-slot="sidebar-inner" class={sidebarInnerClassName}>
        {@render children?.()}
      </div>
      <SidebarPrimitive.Close data-slot="sidebar-close" class={sidebarCloseClassName}>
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
{/if}
