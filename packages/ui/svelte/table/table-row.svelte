<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { tableRowClassName } from '../../styles/table.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLAttributes<HTMLTableRowElement> & { ref?: HTMLElement | null } = $props()
</script>

<tr
  bind:this={ref}
  data-slot="table-row"
  class={cn(tableRowClassName, className)}
  {...restProps}
>
  {@render children?.()}
</tr>
