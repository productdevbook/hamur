<script lang="ts">
  import {
    GridList,
    GridListGroup,
    GridListGroupLabel,
    GridListItem,
    GridListItemContent,
    GridListItemDescription,
    GridListItemHandle,
    GridListItemIndicator,
    GridListItemText,
  } from '../../../svelte/grid-list'

  let {
    multiple = false,
    allowMove = false,
    class: className,
  }: { multiple?: boolean; allowMove?: boolean; class?: string } = $props()
</script>

<GridList
  aria-label="Files"
  class={className}
  selectable
  {multiple}
  {allowMove}
  defaultValue={multiple ? ['report'] : 'report'}
>
  <GridListGroup>
    <GridListGroupLabel>Recent</GridListGroupLabel>
    <GridListItem value="report">
      <GridListItemContent>
        <GridListItemHandle />
        <GridListItemIndicator keepMounted />
        <GridListItemText>Report.pdf</GridListItemText>
        <GridListItemDescription>2 MB</GridListItemDescription>
      </GridListItemContent>
    </GridListItem>
    <GridListItem value="notes">
      <GridListItemContent>
        <GridListItemHandle />
        <GridListItemIndicator keepMounted />
        <GridListItemText>Notes.md</GridListItemText>
      </GridListItemContent>
    </GridListItem>
  </GridListGroup>
</GridList>
