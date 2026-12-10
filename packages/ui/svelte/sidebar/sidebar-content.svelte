<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { sidebarContentClassName } from '../../styles/sidebar.ts'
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
  data-slot="sidebar-content" data-sidebar="content"
  class={cn(sidebarContentClassName, className)}
  {...restProps}
>
  {@render children?.()}
</div>
