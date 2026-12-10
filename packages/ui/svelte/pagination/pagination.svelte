<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { paginationClassName } from '../../styles/pagination.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLElement> & { ref?: HTMLElement | null } = $props()
</script>

<!-- React's (and shadcn's) markup keeps role="navigation" on the <nav>. -->
<!-- svelte-ignore a11y_no_redundant_roles -->
<nav
  bind:this={ref}
  role="navigation"
  aria-label="pagination"
  data-slot="pagination"
  class={cn(paginationClassName, className)}
  {...restProps}
>
  {@render children?.()}
</nav>
