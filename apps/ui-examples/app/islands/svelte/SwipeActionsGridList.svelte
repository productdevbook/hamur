<script lang="ts">
  import { GridList } from '@hamur/ui-svelte/grid-list'
  import { SwipeActions } from '@hamur/ui-svelte/swipe-actions'
  import { play } from './_play'

  let files = $state([
    { name: 'Report.pdf', details: '2.4 MB, edited today' },
    { name: 'Invoice.pdf', details: '180 KB, edited yesterday' },
    { name: 'Notes.md', details: '12 KB, edited Monday' },
  ])
  let last = $state('none')

  function remove(name: string) {
    files = files.filter((file) => file.name !== name)
    last = `Deleted ${name}`
  }
</script>

<div class="stack">
<GridList.Root class="swipe-actions-list" aria-label="Files">
  {#each files as file (file.name)}
  <GridList.Item
    value={file.name}
    class="swipe-actions-item"
    onAction={() => (last = `Opened ${file.name}`)}
  >
    <GridList.ItemContent>
      <SwipeActions.Root class="swipe-actions" {...play('Root')}>
        <SwipeActions.Content class="swipe-actions-content" {...play('Content')}>
          <span class="swipe-actions-body">
            <span class="swipe-actions-name">{file.name}</span>
            <span class="swipe-actions-detail">{file.details}</span>
          </span>
          <SwipeActions.Trigger
            class="swipe-actions-trigger"
            aria-label={`Actions for ${file.name}`}
            {...play('Trigger')}
          >
            More
          </SwipeActions.Trigger>
        </SwipeActions.Content>
        <SwipeActions.Actions class="swipe-actions-actions" {...play('Actions')}>
          <SwipeActions.Action
            class="swipe-actions-action"
            onclick={() => (last = `Shared ${file.name}`)}
            {...play('Action')}
          >
            Share
          </SwipeActions.Action>
          <SwipeActions.Action
            class="swipe-actions-action swipe-actions-danger"
            onclick={() => remove(file.name)}
            {...play('Action')}
          >
            Delete
          </SwipeActions.Action>
        </SwipeActions.Actions>
      </SwipeActions.Root>
    </GridList.ItemContent>
  </GridList.Item>
  {/each}
</GridList.Root>
<p class="muted">Last action: {last}</p>
</div>
