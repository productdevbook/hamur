<script lang="ts">
  import { TreeSelect } from '@hamur/ui-svelte/tree-select'
  import { play } from './_play'

  const labels: Record<string, string> = {
    europe: 'Europe',
    france: 'France',
    paris: 'Paris',
    lyon: 'Lyon',
    germany: 'Germany',
    berlin: 'Berlin',
    munich: 'Munich',
    asia: 'Asia',
    japan: 'Japan',
    tokyo: 'Tokyo',
    osaka: 'Osaka',
  }
  const children: Record<string, string[]> = {
    europe: ['france', 'germany'],
    france: ['paris', 'lyon'],
    germany: ['berlin', 'munich'],
    asia: ['japan'],
    japan: ['tokyo', 'osaka'],
  }
  const roots = ['europe', 'asia']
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

<!-- Typing keeps the matching rows and their ancestors, and opens the branches that hold a match. -->
<TreeSelect.Root
  items={roots}
  getItemChildren={(value: string) => children[value]}
  itemToStringLabel={(value: string) => labels[value]}
  {...play('Root')}
>
  <div class="field">
    <div id="tree-select-filter-label" class="select-label">City</div>
    <TreeSelect.Trigger class="select" aria-labelledby="tree-select-filter-label" {...play('Trigger')}>
      <TreeSelect.Value class="select-value" placeholder="Choose a city" {...play('Value')} />
      <TreeSelect.Icon class="select-icon" {...play('Icon')} />
    </TreeSelect.Trigger>
  </div>
  <TreeSelect.Portal {...play('Portal')}>
    <TreeSelect.Positioner class="select-positioner" sideOffset={6} {...play('Positioner')}>
      <TreeSelect.Popup class="select-popup tree-select-popup" {...play('Popup')}>
        <TreeSelect.Input
          class="input tree-select-input"
          placeholder="Search places"
          aria-label="Search places"
          {...play('Input')}
        />
        <TreeSelect.Tree class="tree tree-select-tree" aria-label="Places" {...play('Tree')}>
          {@render nodes(roots)}
        </TreeSelect.Tree>
        <TreeSelect.Empty class="tree-select-empty" {...play('Empty')}>No places found</TreeSelect.Empty>
        <TreeSelect.Status class="tree-select-status" {...play('Status')} />
      </TreeSelect.Popup>
    </TreeSelect.Positioner>
  </TreeSelect.Portal>
</TreeSelect.Root>
