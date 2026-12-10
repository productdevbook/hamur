<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { drawerHeaderClassName } from '../../styles/drawer.ts'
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
  data-slot="drawer-header"
  class={cn(drawerHeaderClassName, className)}
  {...restProps}
>
  {@render children?.()}
</div>
