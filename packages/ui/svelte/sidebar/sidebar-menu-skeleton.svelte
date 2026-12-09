<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import {
    sidebarMenuSkeletonClassName,
    sidebarMenuSkeletonIconClassName,
    sidebarMenuSkeletonTextClassName,
  } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'
  import { Skeleton } from '../skeleton'

  // base-vega draws a random width from 50% to 90% in state; here `--skeleton-width` (in `style`)
  // sets it, 70% by default.
  let {
    ref = $bindable(null),
    class: className,
    showIcon = false,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & {
    ref?: HTMLElement | null
    showIcon?: boolean
  } = $props()
</script>

<div
  bind:this={ref}
  data-slot="sidebar-menu-skeleton"
  data-sidebar="menu-skeleton"
  class={cn(sidebarMenuSkeletonClassName, className)}
  {...restProps}
>
  {#if showIcon}
    <Skeleton class={sidebarMenuSkeletonIconClassName} data-sidebar="menu-skeleton-icon" />
  {/if}
  <Skeleton class={sidebarMenuSkeletonTextClassName} data-sidebar="menu-skeleton-text" />
</div>
