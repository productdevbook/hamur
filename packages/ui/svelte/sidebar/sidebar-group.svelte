<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { sidebarGroupClassName } from '../../styles/sidebar.ts'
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
  data-slot="sidebar-group" data-sidebar="group"
  class={cn(sidebarGroupClassName, className)}
  {...restProps}
>
  {@render children?.()}
</div>
