<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DataTable as DataTablePrimitive, type DataTableRowHeaderProps } from '@hamur/ui-svelte/data-table'
  import { dataTableRowHeaderClassName } from '../../styles/data-table.ts'
  import { tableCellClassName } from '../../styles/table.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DataTableRowHeaderProps & { ref?: HTMLTableCellElement | null; class?: ClassValue } = $props()
</script>

<DataTablePrimitive.RowHeader
  bind:ref
  data-slot="data-table-row-header"
  class={cn(tableCellClassName, dataTableRowHeaderClassName, className)}
  {...restProps}
/>
