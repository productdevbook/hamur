<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { sidebarMenuSubClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLUListElement> & { ref?: HTMLElement | null } = $props()
</script>

<ul
  bind:this={ref}
  data-slot="sidebar-menu-sub" data-sidebar="menu-sub"
  class={cn(sidebarMenuSubClassName, className)}
  {...restProps}
>
  {@render children?.()}
</ul>
