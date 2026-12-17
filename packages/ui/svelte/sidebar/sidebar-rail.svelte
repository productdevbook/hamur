<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarTriggerProps } from '@hamur/ui-svelte/sidebar'
  import { sidebarRailClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  // A second Trigger on the sidebar's edge. In an `offcanvas` sidebar the closed Panel is inert, so
  // the rail can only collapse it; put a `SidebarTrigger` outside to open it again.
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SidebarTriggerProps & { class?: ClassValue } = $props()
</script>

<SidebarPrimitive.Trigger
  bind:ref
  data-sidebar="rail"
  data-slot="sidebar-rail"
  tabindex={-1}
  title="Toggle Sidebar"
  class={cn(sidebarRailClassName, className)}
  {...restProps}
/>
