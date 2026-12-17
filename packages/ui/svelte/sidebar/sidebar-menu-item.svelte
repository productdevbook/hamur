<script lang="ts">
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarMenuItemProps } from '@hamur/ui-svelte/sidebar'
  import { sidebarMenuItemClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: SidebarMenuItemProps = $props()
</script>

<SidebarPrimitive.MenuItem
  bind:ref
  data-slot="sidebar-menu-item"
  data-sidebar="menu-item"
  class={cn(sidebarMenuItemClassName, className)}
  {...restProps}
>
  {@render children?.()}
</SidebarPrimitive.MenuItem>
