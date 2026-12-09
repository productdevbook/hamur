<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { sidebarMenuItemClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLLIElement> & { ref?: HTMLElement | null } = $props()
</script>

<li
  bind:this={ref}
  data-slot="sidebar-menu-item" data-sidebar="menu-item"
  class={cn(sidebarMenuItemClassName, className)}
  {...restProps}
>
  {@render children?.()}
</li>
