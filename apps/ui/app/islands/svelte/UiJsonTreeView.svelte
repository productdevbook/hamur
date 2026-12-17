<script lang="ts">
  import {
    JsonTreeView,
    JsonTreeViewCount,
    JsonTreeViewGroup,
    JsonTreeViewItem,
    JsonTreeViewItemContent,
    JsonTreeViewItemToggle,
    JsonTreeViewKey,
    JsonTreeViewValue,
  } from '@hamur/ui/svelte/json-tree-view/index.js'

  const profile = {
    id: 4821,
    name: 'Ada Lovelace',
    active: true,
    roles: ['admin', 'editor'],
    address: { city: 'London', country: 'GB', geo: { lat: 51.5072, lng: -0.1276 } },
    manager: null,
  }
</script>

<!-- No shadcn JSON Tree View; the content follows the headless one's demo. -->
<JsonTreeView aria-label="Profile" value={profile} defaultExpandedDepth={2} class="max-w-md">
  {#snippet children(node)}
    <JsonTreeViewItem {node}>
      <JsonTreeViewItemContent>
        <JsonTreeViewItemToggle keepMounted />
        <JsonTreeViewKey />
        {#if node.key !== null}{': '}{/if}
        <JsonTreeViewValue />
        <JsonTreeViewCount />
      </JsonTreeViewItemContent>
      <JsonTreeViewGroup />
    </JsonTreeViewItem>
  {/snippet}
</JsonTreeView>
