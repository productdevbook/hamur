<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DataTable as DataTablePrimitive, type DataTableRootProps } from '@hamur/ui-svelte/data-table'
  import { dataTableClassName } from '../../styles/data-table.ts'
  import { tableClassName } from '../../styles/table.ts'
  import { cn } from '../../styles/utils.ts'

  // The props (`sort`, `onSortChange`, `value`, `selectable`, `aria-label`, …) are the headless
  // Root's; the container takes none.
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DataTableRootProps & { ref?: HTMLTableElement | null; class?: ClassValue } = $props()
</script>

<div data-slot="data-table-container" class={dataTableClassName}>
  <DataTablePrimitive.Root
    bind:ref
    data-slot="data-table"
    class={cn(tableClassName, className)}
    {...restProps}
  />
</div>
