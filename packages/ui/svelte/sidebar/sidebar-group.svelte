<script lang="ts">
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarGroupProps } from '@hamur/ui-svelte/sidebar'
  import { sidebarGroupClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: SidebarGroupProps = $props()
</script>

<SidebarPrimitive.Group
  bind:ref
  data-slot="sidebar-group"
  data-sidebar="group"
  class={cn(sidebarGroupClassName, className)}
  {...restProps}
>
  {@render children?.()}
</SidebarPrimitive.Group>
