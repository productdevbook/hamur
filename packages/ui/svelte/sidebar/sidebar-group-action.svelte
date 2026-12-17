<script lang="ts">
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarGroupActionProps } from '@hamur/ui-svelte/sidebar'
  import { sidebarGroupActionClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: SidebarGroupActionProps = $props()
</script>

<SidebarPrimitive.GroupAction
  bind:ref
  data-slot="sidebar-group-action"
  data-sidebar="group-action"
  class={cn(sidebarGroupActionClassName, className)}
  {...restProps}
>
  {@render children?.()}
</SidebarPrimitive.GroupAction>
