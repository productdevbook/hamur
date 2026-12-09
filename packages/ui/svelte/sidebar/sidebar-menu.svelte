<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { sidebarMenuClassName } from '../../styles/sidebar.ts'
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
  data-slot="sidebar-menu" data-sidebar="menu"
  class={cn(sidebarMenuClassName, className)}
  {...restProps}
>
  {@render children?.()}
</ul>
