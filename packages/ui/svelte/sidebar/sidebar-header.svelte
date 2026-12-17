<script lang="ts">
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarHeaderProps } from '@hamur/ui-svelte/sidebar'
  import { sidebarHeaderClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: SidebarHeaderProps = $props()
</script>

<SidebarPrimitive.Header
  bind:ref
  data-slot="sidebar-header"
  data-sidebar="header"
  class={cn(sidebarHeaderClassName, className)}
  {...restProps}
>
  {@render children?.()}
</SidebarPrimitive.Header>
