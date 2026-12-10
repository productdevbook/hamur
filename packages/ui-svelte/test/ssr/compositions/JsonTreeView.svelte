<script lang="ts">
  import { JsonTreeView } from '../../../src/json-tree-view'

  const value = { name: 'Ada', age: 36, tags: ['math', 'logic'], address: { city: 'London' } }
</script>

<JsonTreeView.Root aria-label="Person" {value}>
  {#snippet children(node)}
    <JsonTreeView.Item {node}>
      <JsonTreeView.ItemContent>
        <JsonTreeView.ItemToggle />
        <JsonTreeView.Key />
        {#if node.key !== null}: {/if}
        <JsonTreeView.Value />
        <JsonTreeView.Count />
      </JsonTreeView.ItemContent>
      <JsonTreeView.Group />
    </JsonTreeView.Item>
  {/snippet}
</JsonTreeView.Root>
