<script lang="ts">
  import {
    SortableList,
    SortableListHandle,
    SortableListItem,
    SortableListList,
    SortableListMoveButton,
  } from '#lib/components/ui/sortable-list/index.js'

  const fruits = ['Apples', 'Bananas', 'Cherries', 'Dates', 'Elderberries']
</script>

{#snippet item(value: string)}
  <SortableListItem {value}>
    <SortableListHandle />
    <span class="flex-1 text-sm">{value}</span>
    <SortableListMoveButton to="previous" />
    <SortableListMoveButton to="next" />
  </SortableListItem>
{/snippet}

<SortableList class="w-64" defaultValue={fruits}>
  <SortableListList aria-label="Fruits" children={item} />
</SortableList>
