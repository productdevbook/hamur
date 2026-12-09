<script lang="ts">
  import type { HTMLTableAttributes } from 'svelte/elements'
  import { tableClassName, tableContainerClassName } from '../../styles/table.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLTableAttributes & { ref?: HTMLTableElement | null } = $props()
</script>

<div data-slot="table-container" class={tableContainerClassName}>
  <table bind:this={ref} data-slot="table" class={cn(tableClassName, className)} {...restProps}>
    {@render children?.()}
  </table>
</div>
