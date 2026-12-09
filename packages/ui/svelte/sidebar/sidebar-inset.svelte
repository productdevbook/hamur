<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { sidebarInsetClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLElement> & { ref?: HTMLElement | null } = $props()
</script>

<main
  bind:this={ref}
  data-slot="sidebar-inset"
  class={cn(sidebarInsetClassName, className)}
  {...restProps}
>
  {@render children?.()}
</main>
