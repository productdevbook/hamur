<script lang="ts">
  import { SortableList } from '../../../src/sortable-list'

  const defaultValue = ['Apples', 'Bananas', 'Cherries']
</script>

<SortableList.Root aria-label="Fruit" name="fruit" {defaultValue}>
  <SortableList.List>
    {#snippet children(item)}
      <SortableList.Item value={item}>
        <SortableList.Handle />
        {item}
        <SortableList.MoveButton to="previous" />
        <SortableList.MoveButton to="next" />
      </SortableList.Item>
    {/snippet}
  </SortableList.List>
</SortableList.Root>
