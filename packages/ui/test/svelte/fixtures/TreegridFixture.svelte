<script lang="ts">
  import {
    Treegrid,
    TreegridBody,
    TreegridCaption,
    TreegridCell,
    TreegridColumnHeader,
    TreegridHeader,
    TreegridRow,
    TreegridRowCheckbox,
    TreegridRowHeader,
    TreegridRowToggle,
    TreegridSelectAllCheckbox,
    TreegridSortTrigger,
  } from '../../../svelte/treegrid'
  import {
    getItemChildren,
    itemToStringLabel,
    items,
    sort,
  } from '../../treegrid-fixture.ts'

  let { class: className }: { class?: string } = $props()
</script>

<Treegrid
  aria-label="Files"
  class={className}
  {items}
  {getItemChildren}
  {itemToStringLabel}
  defaultExpanded={['src']}
  defaultValue={['app']}
  defaultSort={sort}
  selectable
  multiple
  cascade
>
  <TreegridCaption>Files</TreegridCaption>
  <TreegridHeader>
    <TreegridRow>
      <TreegridColumnHeader>
        <TreegridSelectAllCheckbox />
      </TreegridColumnHeader>
      <TreegridColumnHeader column="name">
        <TreegridSortTrigger>Name</TreegridSortTrigger>
      </TreegridColumnHeader>
    </TreegridRow>
  </TreegridHeader>
  <TreegridBody>
    {#snippet children(rows)}
      {#each rows as row (row.value)}
        <TreegridRow {row}>
          <TreegridRowHeader>
            <TreegridRowToggle keepMounted />
            <TreegridRowCheckbox />
          </TreegridRowHeader>
          <TreegridCell>{itemToStringLabel(row.value)}</TreegridCell>
        </TreegridRow>
      {/each}
    {/snippet}
  </TreegridBody>
</Treegrid>
