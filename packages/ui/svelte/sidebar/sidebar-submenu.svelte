<script lang="ts">
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarSubmenuProps } from '@hamur/ui-svelte/sidebar'
  import { sidebarSubmenuClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: SidebarSubmenuProps = $props()
</script>

<SidebarPrimitive.Submenu
  bind:ref
  data-sidebar="submenu"
  class={cn(sidebarSubmenuClassName, className)}
  {...restProps}
>
  {@render children?.()}
</SidebarPrimitive.Submenu>
