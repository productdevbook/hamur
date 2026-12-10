<script lang="ts">
  import { Tree } from '@hamur/ui-svelte/tree'
  import { play } from '../play'

  const labels: Record<string, string> = {
    inbox: 'Inbox',
    archive: 'Archive',
    report: 'Report.pdf',
    invoice: 'Invoice.pdf',
    minutes: 'Minutes.txt',
    notes: 'Notes.md',
  }
  // Folders stay at the top level; mail moves between them or to the top level.
  const folders = ['inbox', 'archive']

  interface Move {
    items: string[]
    target: string | null
    position: 'before' | 'after' | 'inside'
  }

  // The children of each folder, and of the top level (`root`).
  let lists = $state<Record<string, string[]>>({
    root: ['inbox', 'archive', 'notes'],
    inbox: ['report', 'invoice'],
    archive: ['minutes'],
  })

  function canMove({ items, target, position }: Move) {
    const movesFolder = items.some((value) => folders.includes(value))
    if (position === 'inside') {
      return target !== null && folders.includes(target) && !movesFolder
    }
    return !movesFolder || lists.root.includes(target!)
  }

  /** The app applies a move to its own data: out of the old lists, then into the new place. */
  function onItemMove({ items, target, position }: Move) {
    const next: Record<string, string[]> = {}
    for (const [key, list] of Object.entries(lists)) {
      next[key] = list.filter((value) => !items.includes(value))
    }
    if (position === 'inside') {
      const key = target ?? 'root'
      next[key] = [...(next[key] ?? []), ...items]
    } else {
      const parent = Object.keys(next).find((key) => next[key].includes(target!))!
      const index = next[parent].indexOf(target!) + (position === 'after' ? 1 : 0)
      next[parent] = [...next[parent].slice(0, index), ...items, ...next[parent].slice(index)]
    }
    lists = next
  }
</script>

{#snippet nodes(values: string[])}
  {#each values as value (value)}
    <Tree.Item {value} class="tree-item" {...play('Item')}>
      <Tree.ItemContent class="tree-row" {...play('ItemContent')}>
        <Tree.ItemToggle keepMounted class="tree-toggle" {...play('ItemToggle')}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M6 4l4 4-4 4" /></svg>
        </Tree.ItemToggle>
        <Tree.ItemText class="tree-text" {...play('ItemText')}>{labels[value]}</Tree.ItemText>
      </Tree.ItemContent>
      {#if lists[value]?.length}
        <Tree.Group class="tree-group" {...play('Group')}>
          {@render nodes(lists[value])}
        </Tree.Group>
      {/if}
    </Tree.Item>
  {/each}
{/snippet}

<div class="stack">
  <Tree.Root
    class="tree"
    aria-label="Mail"
    allowMove
    defaultExpanded={folders}
    {canMove}
    {onItemMove}
    {...play('Root')}
  >
    {@render nodes(lists.root)}
  </Tree.Root>
  <p class="muted">Drag a row, or press Ctrl+X on it, move to a place and press Ctrl+V.</p>
</div>
