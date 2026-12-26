<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import { sidebarSwipeAreaClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof SidebarPrimitive.SwipeArea> = $props()
</script>

<SidebarPrimitive.SwipeArea
  bind:ref
  data-slot="sidebar-swipe-area"
  class={cn(sidebarSwipeAreaClassName, className)}
  {...restProps}
/>
