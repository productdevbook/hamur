<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DataTable as DataTablePrimitive, type DataTableBodyProps } from '@hamur/ui-svelte/data-table'
  import { tableBodyClassName } from '../../styles/table.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DataTableBodyProps & { ref?: HTMLTableSectionElement | null; class?: ClassValue } = $props()
</script>

<DataTablePrimitive.Body
  bind:ref
  data-slot="data-table-body"
  class={cn(tableBodyClassName, className)}
  {...restProps}
/>
