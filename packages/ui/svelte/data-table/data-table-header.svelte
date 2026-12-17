<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DataTable as DataTablePrimitive, type DataTableHeaderProps } from '@hamur/ui-svelte/data-table'
  import { tableHeaderClassName } from '../../styles/table.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DataTableHeaderProps & { ref?: HTMLTableSectionElement | null; class?: ClassValue } = $props()
</script>

<DataTablePrimitive.Header
  bind:ref
  data-slot="data-table-header"
  class={cn(tableHeaderClassName, className)}
  {...restProps}
/>
