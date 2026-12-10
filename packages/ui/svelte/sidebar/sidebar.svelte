<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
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
  import { SIDEBAR_WIDTH_MOBILE, sidebarSheet, useSidebar } from './sidebar-context.svelte'

  let {
    ref = $bindable(null),
    side = 'left',
    variant = 'sidebar',
    collapsible = 'offcanvas',
    class: className,
    dir,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & {
    ref?: HTMLElement | null
    side?: 'left' | 'right'
    variant?: 'sidebar' | 'floating' | 'inset'
    collapsible?: 'offcanvas' | 'icon' | 'none'
  } = $props()

  const sidebar = useSidebar()
  const floating = $derived(variant === 'floating' || variant === 'inset')
</script>

{#if collapsible === 'none'}
  <div bind:this={ref} data-slot="sidebar" class={cn(sidebarClassName, className)} {...restProps}>
    {@render children?.()}
  </div>
{:else if sidebar.isMobile}
  <Sheet handle={sidebarSheet}>
    <SheetContent
      {dir}
      data-sidebar="sidebar"
      data-slot="sidebar"
      data-mobile="true"
      class={sidebarMobileClassName}
      style={`--sidebar-width: ${SIDEBAR_WIDTH_MOBILE}`}
      {side}
    >
      <SheetHeader class={sidebarMobileHeaderClassName}>
        <SheetTitle>Sidebar</SheetTitle>
        <SheetDescription>Displays the mobile sidebar.</SheetDescription>
      </SheetHeader>
      <div class={sidebarMobileInnerClassName}>{@render children?.()}</div>
    </SheetContent>
  </Sheet>
{:else}
  <div
    class={sidebarDesktopClassName}
    data-state={sidebar.state}
    data-collapsible={sidebar.state === 'collapsed' ? collapsible : ''}
    data-variant={variant}
    data-side={side}
    data-slot="sidebar"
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
      bind:this={ref}
      data-slot="sidebar-container"
      data-side={side}
      class={cn(
        sidebarContainerClassName,
        floating ? sidebarContainerFloatingClassName : sidebarContainerSidebarClassName,
        className,
      )}
      {...restProps}
    >
      <div data-sidebar="sidebar" data-slot="sidebar-inner" class={sidebarInnerClassName}>
        {@render children?.()}
      </div>
    </div>
  </div>
{/if}
