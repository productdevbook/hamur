<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DataTable as DataTablePrimitive, type DataTableRowProps } from '@hamur/ui-svelte/data-table'
  import { dataTableRowClassName } from '../../styles/data-table.ts'
  import { tableRowClassName } from '../../styles/table.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DataTableRowProps & { ref?: HTMLTableRowElement | null; class?: ClassValue } = $props()
</script>

<DataTablePrimitive.Row
  bind:ref
  data-slot="data-table-row"
  class={cn(tableRowClassName, dataTableRowClassName, className)}
  {...restProps}
/>
