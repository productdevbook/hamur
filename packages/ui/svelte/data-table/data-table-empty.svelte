<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DataTable as DataTablePrimitive, type DataTableEmptyProps } from '@hamur/ui-svelte/data-table'
  import { dataTableEmptyClassName } from '../../styles/data-table.ts'
  import { tableCellClassName, tableRowClassName } from '../../styles/table.ts'
  import { cn } from '../../styles/utils.ts'

  // The row shown while the body has no rows; `colspan` is the number of columns.
  let {
    ref = $bindable(null),
    class: className,
    colspan,
    children,
    ...restProps
  }: DataTableEmptyProps & { ref?: HTMLTableRowElement | null; class?: ClassValue
    colspan?: number
  } = $props()
</script>

<DataTablePrimitive.Empty
  bind:ref
  data-slot="data-table-empty"
  class={cn(tableRowClassName, className)}
  {...restProps}
>
  <DataTablePrimitive.Cell
    {colspan}
    data-slot="data-table-cell"
    class={cn(tableCellClassName, dataTableEmptyClassName)}
  >
    {@render children?.()}
  </DataTablePrimitive.Cell>
</DataTablePrimitive.Empty>
