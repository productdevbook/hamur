<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { sidebarHeaderClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & { ref?: HTMLElement | null } = $props()
</script>

<div
  bind:this={ref}
  data-slot="sidebar-header" data-sidebar="header"
  class={cn(sidebarHeaderClassName, className)}
  {...restProps}
>
  {@render children?.()}
</div>
