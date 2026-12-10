<script lang="ts">
  import { DataTable } from '../../../src/data-table'
</script>

<DataTable.Root
  grid
  selectable
  multiple
  defaultValue={['ada']}
  defaultSort={{ column: 'name', direction: 'ascending' }}
>
  <DataTable.Caption>Members</DataTable.Caption>
  <DataTable.Header>
    <DataTable.Row>
      <DataTable.ColumnHeader>
        <DataTable.SelectAllCheckbox>
          <DataTable.CheckboxIndicator>✓</DataTable.CheckboxIndicator>
        </DataTable.SelectAllCheckbox>
      </DataTable.ColumnHeader>
      <DataTable.ColumnHeader column="name">
        <DataTable.SortTrigger>Name <DataTable.SortIndicator /></DataTable.SortTrigger>
      </DataTable.ColumnHeader>
      <DataTable.ColumnHeader>Role</DataTable.ColumnHeader>
    </DataTable.Row>
  </DataTable.Header>
  <DataTable.Body>
    <DataTable.Row value="ada">
      <DataTable.Cell>
        <DataTable.RowCheckbox>
          <DataTable.CheckboxIndicator>✓</DataTable.CheckboxIndicator>
        </DataTable.RowCheckbox>
      </DataTable.Cell>
      <DataTable.RowHeader>Ada Lovelace</DataTable.RowHeader>
      <DataTable.Cell>Admin</DataTable.Cell>
    </DataTable.Row>
    <DataTable.Row value="grace" disabled>
      <DataTable.Cell>
        <DataTable.RowCheckbox>
          <DataTable.CheckboxIndicator>✓</DataTable.CheckboxIndicator>
        </DataTable.RowCheckbox>
      </DataTable.Cell>
      <DataTable.RowHeader>Grace Hopper</DataTable.RowHeader>
      <DataTable.Cell><button type="button">Edit</button></DataTable.Cell>
    </DataTable.Row>
  </DataTable.Body>
  <DataTable.Footer>
    <DataTable.Row>
      <DataTable.Cell></DataTable.Cell>
      <DataTable.Cell>2 members</DataTable.Cell>
      <DataTable.Cell></DataTable.Cell>
    </DataTable.Row>
  </DataTable.Footer>
</DataTable.Root>
<DataTable.Root aria-label="Empty">
  <DataTable.Body>
    <DataTable.Empty>
      <DataTable.Cell colSpan={3}>No members</DataTable.Cell>
    </DataTable.Empty>
  </DataTable.Body>
</DataTable.Root>
<p>after</p>
