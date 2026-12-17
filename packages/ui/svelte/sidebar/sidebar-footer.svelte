<script lang="ts">
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarFooterProps } from '@hamur/ui-svelte/sidebar'
  import { sidebarFooterClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: SidebarFooterProps = $props()
</script>

<SidebarPrimitive.Footer
  bind:ref
  data-slot="sidebar-footer"
  data-sidebar="footer"
  class={cn(sidebarFooterClassName, className)}
  {...restProps}
>
  {@render children?.()}
</SidebarPrimitive.Footer>
