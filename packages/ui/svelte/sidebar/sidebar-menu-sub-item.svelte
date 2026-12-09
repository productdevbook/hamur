<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { sidebarMenuSubItemClassName } from '../../styles/sidebar.ts'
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
  data-slot="sidebar-menu-sub-item" data-sidebar="menu-sub-item"
  class={cn(sidebarMenuSubItemClassName, className)}
  {...restProps}
>
  {@render children?.()}
</li>
