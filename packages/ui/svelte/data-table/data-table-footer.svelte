<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DataTable as DataTablePrimitive, type DataTableFooterProps } from '@hamur/ui-svelte/data-table'
  import { tableFooterClassName } from '../../styles/table.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DataTableFooterProps & { ref?: HTMLTableSectionElement | null; class?: ClassValue } = $props()
</script>

<DataTablePrimitive.Footer
  bind:ref
  data-slot="data-table-footer"
  class={cn(tableFooterClassName, className)}
  {...restProps}
/>
