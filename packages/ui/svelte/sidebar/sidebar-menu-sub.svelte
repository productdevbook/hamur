<script lang="ts">
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarMenuProps } from '@hamur/ui-svelte/sidebar'
  import { sidebarMenuSubClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: SidebarMenuProps = $props()
</script>

<SidebarPrimitive.Menu
  bind:ref
  data-slot="sidebar-menu-sub"
  data-sidebar="menu-sub"
  class={cn(sidebarMenuSubClassName, className)}
  {...restProps}
>
  {@render children?.()}
</SidebarPrimitive.Menu>
