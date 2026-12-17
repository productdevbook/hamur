<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarMenuActionProps } from '@hamur/ui-svelte/sidebar'
  import {
    sidebarMenuActionClassName,
    sidebarMenuActionHoverClassName,
  } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    showOnHover = false,
    children,
    ...restProps
  }: SidebarMenuActionProps & { class?: ClassValue; showOnHover?: boolean } = $props()
</script>

<SidebarPrimitive.MenuAction
  bind:ref
  data-sidebar="menu-action"
  class={cn(sidebarMenuActionClassName, showOnHover && sidebarMenuActionHoverClassName, className)}
  {...restProps}
>
  {@render children?.()}
</SidebarPrimitive.MenuAction>
