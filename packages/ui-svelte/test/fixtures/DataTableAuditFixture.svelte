<script lang="ts">
  import { untrack } from 'svelte'
  import { DataTable } from '../../src/data-table'

  let {
    variant = 'plain',
    root = {},
    caption = {},
    header = {},
    body = {},
    footer = {},
    row = {},
    columnHeader = {},
    rowHeader = {},
    cell = {},
    sortTrigger = {},
    sortIndicator = {},
    rowCheckbox = {},
    selectAll = {},
    indicator = {},
    empty = {},
    people = ['ada', 'grace', 'linus'],
    checkboxes = false,
    withCaption = true,
    withFooter = true,
    renderPart = '',
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  const names = [
    'root', 'caption', 'header', 'body', 'footer', 'row', 'columnHeader', 'rowHeader', 'cell',
    'sortTrigger', 'sortIndicator', 'rowCheckbox', 'selectAll', 'indicator', 'empty',
  ]
  let refs = $state<Record<string, HTMLElement | null>>(
    Object.fromEntries(names.map((name) => [name, null])),
  )
  $effect(() => {
    const current = { ...refs }
    untrack(() => record('refs', current))
  })
</script>

{#snippet custom(props: Record<string, any>, state: any)}
  <i data-rendered={`${state.selected ?? state.sorted ?? state.checked ?? state.sortDirection ?? state.empty ?? ''}`} {...props}>{@render props.children?.()}</i>
{/snippet}

{#snippet table()}
  {#if withCaption}
    <DataTable.Caption data-testid="caption" bind:ref={refs.caption} render={renderPart === 'caption' ? custom : undefined} {...caption}>People</DataTable.Caption>
  {/if}
  <DataTable.Header data-testid="header" bind:ref={refs.header} {...header}>
    <DataTable.Row data-testid="head-row">
      {#if checkboxes}
        <DataTable.ColumnHeader data-testid="head-select">
          <DataTable.SelectAllCheckbox data-testid="select-all" bind:ref={refs.selectAll} render={renderPart === 'selectAll' ? custom : undefined} {...selectAll}>
            <DataTable.CheckboxIndicator data-testid="select-all-indicator" bind:ref={refs.indicator} render={renderPart === 'indicator' ? custom : undefined} {...indicator}>ok</DataTable.CheckboxIndicator>
          </DataTable.SelectAllCheckbox>
        </DataTable.ColumnHeader>
      {/if}
      <DataTable.ColumnHeader column="name" label="Name" columnIndex={checkboxes ? 1 : 0} data-testid="head-name" bind:ref={refs.columnHeader} render={renderPart === 'columnHeader' ? custom : undefined} {...columnHeader}>
        <DataTable.SortTrigger data-testid="sort-name" bind:ref={refs.sortTrigger} render={renderPart === 'sortTrigger' ? custom : undefined} {...sortTrigger}>
          Name <DataTable.SortIndicator data-testid="sort-indicator" bind:ref={refs.sortIndicator} render={renderPart === 'sortIndicator' ? custom : undefined} {...sortIndicator} />
        </DataTable.SortTrigger>
      </DataTable.ColumnHeader>
      <DataTable.ColumnHeader column="role" columnIndex={checkboxes ? 2 : 1} data-testid="head-role">Role</DataTable.ColumnHeader>
    </DataTable.Row>
  </DataTable.Header>
  <DataTable.Body data-testid="body" bind:ref={refs.body} {...body}>
    {#each people as person (person)}
      <DataTable.Row value={person} data-testid={`row-${person}`} bind:ref={refs.row} render={renderPart === 'row' ? custom : undefined} {...row}>
        {#if checkboxes}
          <DataTable.Cell data-testid={`select-${person}`}>
            <DataTable.RowCheckbox data-testid={`check-${person}`} bind:ref={refs.rowCheckbox} render={renderPart === 'rowCheckbox' ? custom : undefined} {...rowCheckbox}>
              <DataTable.CheckboxIndicator data-testid={`check-indicator-${person}`}>ok</DataTable.CheckboxIndicator>
            </DataTable.RowCheckbox>
          </DataTable.Cell>
        {/if}
        <DataTable.RowHeader data-testid={`name-${person}`} bind:ref={refs.rowHeader} render={renderPart === 'rowHeader' ? custom : undefined} {...rowHeader}>{person}</DataTable.RowHeader>
        <DataTable.Cell data-testid={`role-${person}`} bind:ref={refs.cell} render={renderPart === 'cell' ? custom : undefined} {...cell}>Member</DataTable.Cell>
      </DataTable.Row>
    {/each}
    {#if people.length === 0}
      <DataTable.Empty data-testid="empty" bind:ref={refs.empty} render={renderPart === 'empty' ? custom : undefined} {...empty}>
        <DataTable.Cell colSpan={3} data-testid="empty-cell">Nobody</DataTable.Cell>
      </DataTable.Empty>
    {/if}
  </DataTable.Body>
  {#if withFooter}
    <DataTable.Footer data-testid="footer" bind:ref={refs.footer} {...footer}>
      <DataTable.Row data-testid="foot-row">
        {#if checkboxes}<DataTable.Cell></DataTable.Cell>{/if}
        <DataTable.Cell>{people.length} people</DataTable.Cell>
        <DataTable.Cell></DataTable.Cell>
      </DataTable.Row>
    </DataTable.Footer>
  {/if}
{/snippet}

{#if variant === 'plain'}
  <DataTable.Root
    data-testid="root"
    bind:ref={refs.root}
    render={renderPart === 'root' ? custom : undefined}
    {...root}
  >
    {@render table()}
  </DataTable.Root>
  <button type="button" data-testid="outside">Outside</button>
{:else if variant === 'orphan'}
  <DataTable.Row data-testid="orphan" />
{:else if variant === 'cell-outside-row'}
  <DataTable.Root aria-label="People" data-testid="root">
    <DataTable.Body>
      <DataTable.Cell data-testid="loose">x</DataTable.Cell>
    </DataTable.Body>
  </DataTable.Root>
{:else if variant === 'row-outside-section'}
  <DataTable.Root aria-label="People" data-testid="root">
    <DataTable.Row data-testid="loose" />
  </DataTable.Root>
{:else if variant === 'trigger-outside-header'}
  <DataTable.Root aria-label="People" data-testid="root">
    <DataTable.Body>
      <DataTable.Row value="a"><DataTable.Cell><DataTable.SortTrigger>S</DataTable.SortTrigger></DataTable.Cell></DataTable.Row>
    </DataTable.Body>
  </DataTable.Root>
{:else if variant === 'indicator-outside'}
  <DataTable.Root aria-label="People" data-testid="root">
    <DataTable.Body>
      <DataTable.Row value="a"><DataTable.Cell><DataTable.CheckboxIndicator>x</DataTable.CheckboxIndicator></DataTable.Cell></DataTable.Row>
    </DataTable.Body>
  </DataTable.Root>
{/if}
