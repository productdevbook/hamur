<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DataTable as DataTablePrimitive, type DataTableCaptionProps } from '@hamur/ui-svelte/data-table'
  import { dataTableCaptionClassName } from '../../styles/data-table.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DataTableCaptionProps & { ref?: HTMLTableCaptionElement | null; class?: ClassValue } = $props()
</script>

<DataTablePrimitive.Caption
  bind:ref
  data-slot="data-table-caption"
  class={cn(dataTableCaptionClassName, className)}
  {...restProps}
/>
