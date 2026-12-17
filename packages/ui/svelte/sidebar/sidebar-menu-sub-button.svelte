<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarMenuButtonProps } from '@hamur/ui-svelte/sidebar'
  import { sidebarMenuSubButtonClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    size = 'md',
    isActive = false,
    children,
    ...restProps
  }: SidebarMenuButtonProps & {
    class?: ClassValue
    size?: 'sm' | 'md'
    isActive?: boolean
  } = $props()
</script>

<SidebarPrimitive.MenuButton
  bind:ref
  data-sidebar="menu-sub-button"
  data-size={size}
  active={isActive}
  class={cn(sidebarMenuSubButtonClassName, className)}
  {...restProps}
>
  {@render children?.()}
</SidebarPrimitive.MenuButton>
