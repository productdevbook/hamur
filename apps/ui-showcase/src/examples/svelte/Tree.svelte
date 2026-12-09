<script lang="ts">
  import { Tree } from '@hamur/ui-svelte/tree'
  import { play } from '../play'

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
            { value: 'button', label: 'Button.tsx' },
            { value: 'dialog', label: 'Dialog.tsx' },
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
    <Tree.Item value={node.value} class="tree-item" {...play('Item')}>
      <Tree.ItemContent class="tree-row" {...play('ItemContent')}>
        <Tree.ItemToggle keepMounted class="tree-toggle" {...play('ItemToggle')}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M6 4l4 4-4 4" /></svg>
        </Tree.ItemToggle>
        <Tree.ItemText class="tree-text" {...play('ItemText')}>{node.label}</Tree.ItemText>
      </Tree.ItemContent>
      {#if node.children}
        <Tree.Group class="tree-group" {...play('Group')}>
          {@render nodes(node.children)}
        </Tree.Group>
      {/if}
    </Tree.Item>
  {/each}
{/snippet}

<Tree.Root class="tree" aria-label="Files" defaultExpanded={['src']} defaultValue="index" {...play('Root')}>
  {@render nodes(files)}
</Tree.Root>
