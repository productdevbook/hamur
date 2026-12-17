<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DataTable as DataTablePrimitive, type DataTableCellProps } from '@hamur/ui-svelte/data-table'
  import { tableCellClassName } from '../../styles/table.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DataTableCellProps & { ref?: HTMLTableCellElement | null; class?: ClassValue } = $props()
</script>

<DataTablePrimitive.Cell
  bind:ref
  data-slot="data-table-cell"
  class={cn(tableCellClassName, className)}
  {...restProps}
/>
