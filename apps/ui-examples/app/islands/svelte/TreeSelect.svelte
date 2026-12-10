<script lang="ts">
  import { TreeSelect } from '@hamur/ui-svelte/tree-select'
  import { play } from './_play'

  const labels: Record<string, string> = {
    documents: 'Documents',
    work: 'Work',
    reports: 'Reports',
    slides: 'Slides',
    personal: 'Personal',
    pictures: 'Pictures',
    music: 'Music',
  }
  const children: Record<string, string[]> = {
    documents: ['work', 'personal'],
    work: ['reports', 'slides'],
  }
  const roots = ['documents', 'pictures', 'music']
</script>

{#snippet nodes(values: string[])}
  {#each values as value (value)}
    <TreeSelect.Item {value} class="tree-item" {...play('Item')}>
      <TreeSelect.ItemContent class="tree-row" {...play('ItemContent')}>
        <TreeSelect.ItemToggle keepMounted class="tree-toggle" {...play('ItemToggle')}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M6 4l4 4-4 4" /></svg>
        </TreeSelect.ItemToggle>
        <TreeSelect.ItemText class="tree-text" {...play('ItemText')}>{labels[value]}</TreeSelect.ItemText>
      </TreeSelect.ItemContent>
      {#if children[value]}
        <TreeSelect.Group class="tree-group" {...play('Group')}>
          {@render nodes(children[value])}
        </TreeSelect.Group>
      {/if}
    </TreeSelect.Item>
  {/each}
{/snippet}

<!-- The whole tree as data, so the trigger can name the value while the popup is closed. -->
<TreeSelect.Root
  items={roots}
  getItemChildren={(value: string) => children[value]}
  itemToStringLabel={(value: string) => labels[value]}
  defaultExpanded={['documents']}
  {...play('Root')}
>
  <div class="field">
    <div id="tree-select-label" class="select-label">Folder</div>
    <TreeSelect.Trigger class="select" aria-labelledby="tree-select-label" {...play('Trigger')}>
      <TreeSelect.Value class="select-value" placeholder="Choose a folder" {...play('Value')} />
      <TreeSelect.Icon class="select-icon" {...play('Icon')} />
    </TreeSelect.Trigger>
  </div>
  <TreeSelect.Portal {...play('Portal')}>
    <TreeSelect.Positioner class="select-positioner" sideOffset={6} {...play('Positioner')}>
      <TreeSelect.Popup class="select-popup tree-select-popup" {...play('Popup')}>
        <TreeSelect.Tree class="tree tree-select-tree" aria-label="Folders" {...play('Tree')}>
          {@render nodes(roots)}
        </TreeSelect.Tree>
      </TreeSelect.Popup>
    </TreeSelect.Positioner>
  </TreeSelect.Portal>
</TreeSelect.Root>
