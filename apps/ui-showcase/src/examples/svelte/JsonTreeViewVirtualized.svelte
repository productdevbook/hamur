<script lang="ts">
  import { JsonTreeView } from '@hamur/ui-svelte/json-tree-view'
  import { play } from '../play'

  const directory = {
    users: Array.from({ length: 5000 }, (_, index) => ({ id: index + 1, name: `User ${index + 1}` })),
  }
</script>

<JsonTreeView.Root
  class="json-tree json-tree-scroll json-tree-virtual"
  aria-label="Directory"
  value={directory}
  virtualized
  rangeThreshold={Infinity}
  {...play('Root')}
>
  {#snippet children(node)}
    <JsonTreeView.Item {node} class="json-tree-item" {...play('Item')}>
      <JsonTreeView.ItemContent class="json-tree-row" {...play('ItemContent')}>
        <JsonTreeView.ItemToggle keepMounted class="json-tree-toggle" {...play('ItemToggle')}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M6 4l4 4-4 4" />
          </svg>
        </JsonTreeView.ItemToggle>
        <JsonTreeView.Key class="json-tree-key" {...play('Key')} />
        {#if node.key !== null}{': '}{/if}
        <JsonTreeView.Value class="json-tree-value" {...play('Value')} />
        <JsonTreeView.Count class="json-tree-count" {...play('Count')} />
      </JsonTreeView.ItemContent>
      <JsonTreeView.Group {...play('Group')} />
    </JsonTreeView.Item>
  {/snippet}
</JsonTreeView.Root>
