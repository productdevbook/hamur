<script lang="ts">
  import {
    SortableList,
    SortableListHandle,
    SortableListItem,
    SortableListList,
    SortableListMoveButton,
  } from '../../../svelte/sortable-list'

  let { label, defaultValue }: { label: string; defaultValue: string[] } = $props()
</script>

{#snippet item(value: string)}
  <SortableListItem {value}>
    <SortableListHandle />
    <span>{value}</span>
    <SortableListMoveButton to="previous" />
    <SortableListMoveButton to="next" />
  </SortableListItem>
{/snippet}

<SortableList class="mt-7" {defaultValue}>
  <SortableListList aria-label={label} children={item} />
</SortableList>
