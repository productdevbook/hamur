<script lang="ts">
  import type { HTMLTdAttributes } from 'svelte/elements'
  import { tableCellClassName } from '../../styles/table.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLTdAttributes & { ref?: HTMLElement | null } = $props()
</script>

<td
  bind:this={ref}
  data-slot="table-cell"
  class={cn(tableCellClassName, className)}
  {...restProps}
>
  {@render children?.()}
</td>
