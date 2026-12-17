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
  } from '../../../svelte/json-tree-view'
  import { value } from '../../json-tree-view-fixture.ts'

  let { class: className }: { class?: string } = $props()
</script>

<JsonTreeView aria-label="Profile" class={className} {value} defaultExpandedDepth={5}>
  {#snippet children(node)}
    <JsonTreeViewItem {node}>
      <JsonTreeViewItemContent>
        <JsonTreeViewItemToggle keepMounted />
        <JsonTreeViewKey />
        <JsonTreeViewValue />
        <JsonTreeViewCount />
      </JsonTreeViewItemContent>
      <JsonTreeViewGroup />
    </JsonTreeViewItem>
  {/snippet}
</JsonTreeView>
