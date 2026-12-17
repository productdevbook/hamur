<script lang="ts">
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarNavProps } from '@hamur/ui-svelte/sidebar'
  import { sidebarNavClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: SidebarNavProps = $props()
</script>

<SidebarPrimitive.Nav
  bind:ref
  data-slot="sidebar-nav"
  data-sidebar="nav"
  class={cn(sidebarNavClassName, className)}
  {...restProps}
>
  {@render children?.()}
</SidebarPrimitive.Nav>
