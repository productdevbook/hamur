<script lang="ts">
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarGroupTriggerProps } from '@hamur/ui-svelte/sidebar'
  import { sidebarGroupTriggerClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: SidebarGroupTriggerProps = $props()
</script>

<SidebarPrimitive.GroupTrigger
  bind:ref
  data-sidebar="group-trigger"
  class={cn(sidebarGroupTriggerClassName, className)}
  {...restProps}
>
  {@render children?.()}
</SidebarPrimitive.GroupTrigger>
