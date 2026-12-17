<script lang="ts">
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarContentProps } from '@hamur/ui-svelte/sidebar'
  import { sidebarContentClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: SidebarContentProps = $props()
</script>

<SidebarPrimitive.Content
  bind:ref
  data-slot="sidebar-content"
  data-sidebar="content"
  class={cn(sidebarContentClassName, className)}
  {...restProps}
>
  {@render children?.()}
</SidebarPrimitive.Content>
