<script lang="ts">
  import { Treegrid } from '../../../src/treegrid'

  const tree: Record<string, readonly string[]> = { src: ['app', 'lib'], lib: ['util'] }
  const names: Record<string, string> = {
    src: 'src',
    app: 'app.ts',
    lib: 'lib',
    util: 'util.ts',
    readme: 'README.md',
  }
</script>

<Treegrid.Root
  items={['src', 'readme']}
  getItemChildren={(item) => tree[item]}
  itemToStringLabel={(item) => names[item]}
  defaultExpanded={['src']}
  defaultValue={['app']}
  selectable
  multiple
  columnCount={2}
>
  <Treegrid.Caption>Files</Treegrid.Caption>
  <Treegrid.Header>
    <Treegrid.Row>
      <Treegrid.ColumnHeader column="name" columnIndex={0}>
        <Treegrid.SelectAllCheckbox>
          <Treegrid.CheckboxIndicator>✓</Treegrid.CheckboxIndicator>
        </Treegrid.SelectAllCheckbox>
        <Treegrid.SortTrigger>Name <Treegrid.SortIndicator /></Treegrid.SortTrigger>
      </Treegrid.ColumnHeader>
      <Treegrid.ColumnHeader columnIndex={1}>Size</Treegrid.ColumnHeader>
    </Treegrid.Row>
  </Treegrid.Header>
  <Treegrid.Body>
    {#snippet children(rows)}
      {#each rows as row (row.value)}
        <Treegrid.Row {row}>
          <Treegrid.RowHeader columnIndex={0}>
            <Treegrid.RowToggle>▸</Treegrid.RowToggle>
            <Treegrid.RowCheckbox>
              <Treegrid.CheckboxIndicator>✓</Treegrid.CheckboxIndicator>
            </Treegrid.RowCheckbox>
            {names[row.value]}
          </Treegrid.RowHeader>
          <Treegrid.Cell columnIndex={1}>1 KB</Treegrid.Cell>
        </Treegrid.Row>
      {/each}
    {/snippet}
  </Treegrid.Body>
  <Treegrid.Footer>
    <Treegrid.Row>
      <Treegrid.Cell columnIndex={0}>Total</Treegrid.Cell>
      <Treegrid.Cell columnIndex={1}>3 KB</Treegrid.Cell>
    </Treegrid.Row>
  </Treegrid.Footer>
</Treegrid.Root>
<Treegrid.Root aria-label="Empty" items={[]}>
  <Treegrid.Body>
    <Treegrid.Empty>
      <Treegrid.Cell colSpan={2}>No files</Treegrid.Cell>
    </Treegrid.Empty>
  </Treegrid.Body>
</Treegrid.Root>
<p>after</p>
