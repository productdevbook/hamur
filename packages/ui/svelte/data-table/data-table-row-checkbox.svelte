<script lang="ts" module>
  import { checkboxClassName, checkboxIndicatorClassName } from '../../styles/checkbox.ts'
</script>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    DataTable as DataTablePrimitive,
    type DataTableRowCheckboxProps,
  } from '@hamur/ui-svelte/data-table'
  import {
    dataTableCheckboxCheckClassName,
    dataTableCheckboxClassName,
  } from '../../styles/data-table.ts'
  import { cn } from '../../styles/utils.ts'

  // A row's checkbox, named "Select" and the row's header; Shift selects the range.
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DataTableRowCheckboxProps & { class?: ClassValue } = $props()
</script>

<DataTablePrimitive.RowCheckbox
  bind:ref
  data-slot="data-table-row-checkbox"
  class={cn(checkboxClassName, dataTableCheckboxClassName, className)}
  {...restProps}
>
  <DataTablePrimitive.CheckboxIndicator
    data-slot="data-table-checkbox-indicator"
    class={checkboxIndicatorClassName}
  >
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={dataTableCheckboxCheckClassName}
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  </DataTablePrimitive.CheckboxIndicator>
</DataTablePrimitive.RowCheckbox>
