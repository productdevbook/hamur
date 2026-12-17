<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DataTable as DataTablePrimitive, type DataTableColumnHeaderProps } from '@hamur/ui-svelte/data-table'
  import { tableHeadClassName } from '../../styles/table.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DataTableColumnHeaderProps & { ref?: HTMLTableCellElement | null; class?: ClassValue } = $props()
</script>

<DataTablePrimitive.ColumnHeader
  bind:ref
  data-slot="data-table-column-header"
  class={cn(tableHeadClassName, className)}
  {...restProps}
/>
