<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { sidebarMenuBadgeClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & { ref?: HTMLElement | null } = $props()
</script>

<div
  bind:this={ref}
  data-slot="sidebar-menu-badge" data-sidebar="menu-badge"
  class={cn(sidebarMenuBadgeClassName, className)}
  {...restProps}
>
  {@render children?.()}
</div>
