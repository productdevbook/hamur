<script lang="ts">
  import { Tree } from '@hamur/ui-svelte/tree'
  import { play } from '../play'

  const toppings = [
    {
      value: 'cheese',
      label: 'Cheese',
      children: [
        { value: 'mozzarella', label: 'Mozzarella' },
        { value: 'parmesan', label: 'Parmesan' },
      ],
    },
    {
      value: 'vegetables',
      label: 'Vegetables',
      children: [
        { value: 'olives', label: 'Olives' },
        { value: 'peppers', label: 'Peppers' },
        { value: 'onions', label: 'Onions' },
      ],
    },
  ]
  let value = $state<string[]>(['mozzarella'])
</script>

{#snippet row(label: string)}
  <Tree.ItemContent class="tree-row" {...play('ItemContent')}>
    <Tree.ItemToggle keepMounted class="tree-toggle" {...play('ItemToggle')}>
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M6 4l4 4-4 4" /></svg>
    </Tree.ItemToggle>
    <Tree.ItemIndicator keepMounted class="tree-check" {...play('ItemIndicator')}>
      <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
        <path class="tree-check-mark" d="M3 8.5l3 3 7-7" />
        <path class="tree-check-dash" d="M4 8h8" />
      </svg>
    </Tree.ItemIndicator>
    <Tree.ItemText class="tree-text" {...play('ItemText')}>{label}</Tree.ItemText>
  </Tree.ItemContent>
{/snippet}

<div class="stack">
  <Tree.Root
    class="tree"
    aria-label="Toppings"
    multiple
    cascade
    defaultExpanded={['cheese', 'vegetables']}
    {value}
    {...play('Root', { onValueChange: (next: string[]) => (value = next) })}
  >
    {#each toppings as group (group.value)}
      <Tree.Item value={group.value} class="tree-item" {...play('Item')}>
        {@render row(group.label)}
        <Tree.Group class="tree-group" {...play('Group')}>
          {#each group.children as topping (topping.value)}
            <Tree.Item value={topping.value} class="tree-item" {...play('Item')}>
              {@render row(topping.label)}
            </Tree.Item>
          {/each}
        </Tree.Group>
      </Tree.Item>
    {/each}
  </Tree.Root>
  <p class="muted">Checked: {value.join(', ') || 'none'}</p>
</div>
