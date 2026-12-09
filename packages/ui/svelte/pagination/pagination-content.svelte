<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { paginationContentClassName } from '../../styles/pagination.ts'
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
  data-slot="pagination-content"
  class={cn(paginationContentClassName, className)}
  {...restProps}
>
  {@render children?.()}
</ul>
