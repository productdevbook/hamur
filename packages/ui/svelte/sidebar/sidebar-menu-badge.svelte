<script lang="ts">
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarMenuBadgeProps } from '@hamur/ui-svelte/sidebar'
  import { sidebarMenuBadgeClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: SidebarMenuBadgeProps = $props()
</script>

<SidebarPrimitive.MenuBadge
  bind:ref
  data-slot="sidebar-menu-badge"
  data-sidebar="menu-badge"
  class={cn(sidebarMenuBadgeClassName, className)}
  {...restProps}
>
  {@render children?.()}
</SidebarPrimitive.MenuBadge>
