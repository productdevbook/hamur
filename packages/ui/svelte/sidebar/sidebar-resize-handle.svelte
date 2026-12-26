<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import { sidebarResizeHandleClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof SidebarPrimitive.ResizeHandle> = $props()
</script>

<SidebarPrimitive.ResizeHandle
  bind:ref
  data-slot="sidebar-resize-handle"
  class={cn(sidebarResizeHandleClassName, className)}
  {...restProps}
/>
