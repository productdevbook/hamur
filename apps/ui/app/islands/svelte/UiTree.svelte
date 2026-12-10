<script lang="ts">
  import {
    Tree,
    TreeGroup,
    TreeItem,
    TreeItemContent,
    TreeItemText,
    TreeItemToggle,
  } from '@hamur/ui/svelte/tree'

  interface Node {
    value: string
    label: string
    children?: Node[]
  }

  const files: Node[] = [
    {
      value: 'src',
      label: 'src',
      children: [
        {
          value: 'components',
          label: 'components',
          children: [
            { value: 'button', label: 'button.tsx' },
            { value: 'dialog', label: 'dialog.tsx' },
          ],
        },
        { value: 'index', label: 'index.ts' },
      ],
    },
    { value: 'public', label: 'public', children: [{ value: 'favicon', label: 'favicon.svg' }] },
    { value: 'package', label: 'package.json' },
    { value: 'readme', label: 'README.md' },
  ]
</script>

{#snippet nodes(list: Node[])}
  {#each list as node (node.value)}
    <TreeItem value={node.value}>
      <TreeItemContent>
        <TreeItemToggle keepMounted />
        <TreeItemText>{node.label}</TreeItemText>
      </TreeItemContent>
      {#if node.children}
        <TreeGroup>
          {@render nodes(node.children)}
        </TreeGroup>
      {/if}
    </TreeItem>
  {/each}
{/snippet}

<!-- shadcn has no Tree; the content follows the headless Tree's demo. -->
<Tree aria-label="Files" defaultExpanded={['src', 'components']} defaultValue="index" class="w-64">
  {@render nodes(files)}
</Tree>
