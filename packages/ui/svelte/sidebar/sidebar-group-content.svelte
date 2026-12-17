<script lang="ts">
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarGroupContentProps } from '@hamur/ui-svelte/sidebar'
  import { sidebarGroupContentClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: SidebarGroupContentProps = $props()
</script>

<SidebarPrimitive.GroupContent
  bind:ref
  data-slot="sidebar-group-content"
  data-sidebar="group-content"
  class={cn(sidebarGroupContentClassName, className)}
  {...restProps}
>
  {@render children?.()}
</SidebarPrimitive.GroupContent>
