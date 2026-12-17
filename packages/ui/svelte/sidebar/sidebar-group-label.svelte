<script lang="ts">
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarGroupLabelProps } from '@hamur/ui-svelte/sidebar'
  import { sidebarGroupLabelClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: SidebarGroupLabelProps = $props()
</script>

<SidebarPrimitive.GroupLabel
  bind:ref
  data-slot="sidebar-group-label"
  data-sidebar="group-label"
  class={cn(sidebarGroupLabelClassName, className)}
  {...restProps}
>
  {@render children?.()}
</SidebarPrimitive.GroupLabel>
