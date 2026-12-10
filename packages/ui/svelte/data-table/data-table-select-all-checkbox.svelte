<script lang="ts" module>
  import { checkboxClassName, checkboxIndicatorClassName } from '../../styles/checkbox.ts'
</script>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    DataTable as DataTablePrimitive,
    type DataTableSelectAllCheckboxProps,
  } from '@hamur/ui-svelte/data-table'
  import {
    dataTableCheckboxCheckClassName,
    dataTableCheckboxClassName,
    dataTableCheckboxMinusClassName,
  } from '../../styles/data-table.ts'
  import { cn } from '../../styles/utils.ts'

  // The header's checkbox: checked, mixed or not, over the rows of the page.
  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DataTableSelectAllCheckboxProps & { class?: ClassValue } = $props()
</script>

<DataTablePrimitive.SelectAllCheckbox
  bind:ref
  data-slot="data-table-select-all-checkbox"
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
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={dataTableCheckboxMinusClassName}
    >
      <path d="M5 12h14" />
    </svg>
  </DataTablePrimitive.CheckboxIndicator>
</DataTablePrimitive.SelectAllCheckbox>
