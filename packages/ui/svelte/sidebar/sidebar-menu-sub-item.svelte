<script lang="ts">
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarMenuItemProps } from '@hamur/ui-svelte/sidebar'
  import { sidebarMenuSubItemClassName } from '../../styles/sidebar.ts'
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
  data-sidebar="menu-sub-item"
  class={cn(sidebarMenuSubItemClassName, className)}
  {...restProps}
>
  {@render children?.()}
</SidebarPrimitive.MenuItem>
