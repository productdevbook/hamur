<script lang="ts" module>
  import { renderComponent } from '@tanstack/svelte-table'
  import { DataTableColumnHeader, createDataTableColumnHelper } from '../../../svelte/data-table'
  import { data, type Payment } from './DataTablePaymentsFixture.svelte'

  const helper = createDataTableColumnHelper<Payment>()
  const columns = helper.columns([
    helper.accessor('email', {
      enableSorting: false,
      header: ({ column }) => renderComponent(DataTableColumnHeader<Payment>, { column, title: 'Email' }),
    }),
  ])
</script>

<script lang="ts">
  import { DataTable, useDataTable } from '../../../svelte/data-table'

  const table = useDataTable({ columns, data, enableRowSelection: false })
</script>

<DataTable {table} aria-label="Payments" />
