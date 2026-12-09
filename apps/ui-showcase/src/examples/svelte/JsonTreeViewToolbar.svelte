<script lang="ts">
  import { Clipboard } from '@hamur/ui-svelte/clipboard'
  import {
    JsonTreeView,
    formatJsonTreeViewPath,
    getJsonTreeViewContainerIds,
    getJsonTreeViewCopyText,
  } from '@hamur/ui-svelte/json-tree-view'
  import type { JsonTreeViewNode } from '@hamur/ui-svelte/json-tree-view'
  import { play } from '../play'

  const order = {
    id: 'A-1042',
    customer: { name: 'Ada Lovelace', email: 'ada@example.com' },
    address: { city: 'London', geo: { lat: 51.5072, lng: -0.1276 } },
    items: [
      { sku: 'KB-100', name: 'Keyboard', qty: 1, price: 89.5 },
      { sku: 'MS-200', name: 'Mouse', qty: 2, price: 24 },
      { sku: 'CB-300', name: 'Cable', qty: 3, price: 6.25 },
    ],
    paid: true,
    note: null,
  }

  let expanded = $state<string[]>(getJsonTreeViewContainerIds(order, { depth: 1 }))
  let focused = $state.raw<JsonTreeViewNode | null>(null)
</script>

<div class="stack">
  <div class="json-tree-toolbar">
    <button
      type="button"
      class="button"
      onclick={() => (expanded = getJsonTreeViewContainerIds(order))}
    >
      Expand all
    </button>
    <button type="button" class="button" onclick={() => (expanded = [])}>Collapse all</button>
    <Clipboard.Root disabled={!focused} value={() => (focused ? getJsonTreeViewCopyText(focused) : '')}>
      <Clipboard.Trigger class="button">Copy value</Clipboard.Trigger>
    </Clipboard.Root>
    <Clipboard.Root disabled={!focused} value={() => (focused ? formatJsonTreeViewPath(focused.path) : '')}>
      <Clipboard.Trigger class="button">Copy path</Clipboard.Trigger>
    </Clipboard.Root>
  </div>
  <p class="json-tree-readout">
    Path: <code>{focused ? formatJsonTreeViewPath(focused.path) : 'focus a row'}</code>
  </p>
  <JsonTreeView.Root
    class="json-tree"
    aria-label="Order"
    value={order}
    {expanded}
    onExpandedChange={(next: string[]) => (expanded = next)}
    onHighlightChange={(next: JsonTreeViewNode | null) => (focused = next)}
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
</div>
