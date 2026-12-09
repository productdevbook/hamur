<script lang="ts">
  import {
    Tree,
    TreeGroup,
    TreeItem,
    TreeItemContent,
    TreeItemIndicator,
    TreeItemText,
    TreeItemToggle,
  } from '../../../svelte/tree'

  let { cascade = false, class: className }: { cascade?: boolean; class?: string } = $props()
</script>

<Tree
  aria-label="Files"
  class={className}
  multiple={cascade}
  {cascade}
  defaultExpanded={['src']}
  defaultValue={cascade ? ['app'] : 'app'}
>
  <TreeItem value="src">
    <TreeItemContent>
      <TreeItemToggle />
      <TreeItemIndicator keepMounted />
      <TreeItemText>src</TreeItemText>
    </TreeItemContent>
    <TreeGroup>
      <TreeItem value="app">
        <TreeItemContent>
          <TreeItemIndicator keepMounted />
          <TreeItemText>app.ts</TreeItemText>
        </TreeItemContent>
      </TreeItem>
      <TreeItem value="lib">
        <TreeItemContent>
          <TreeItemIndicator keepMounted />
          <TreeItemText>lib.ts</TreeItemText>
        </TreeItemContent>
      </TreeItem>
    </TreeGroup>
  </TreeItem>
</Tree>
