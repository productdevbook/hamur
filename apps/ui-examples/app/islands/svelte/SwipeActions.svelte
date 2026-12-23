<script lang="ts">
  import { SwipeActions } from '@hamur/ui-svelte/swipe-actions'
  import { play } from './_play'

  const FILES = [
    { name: 'Report.pdf', details: '2.4 MB, edited today' },
    { name: 'Invoice.pdf', details: '180 KB, edited yesterday' },
    { name: 'Notes.md', details: '12 KB, edited Monday' },
  ]

  let files = $state(FILES)
  let status = $state('Swipe a row, or press More')
  let removed = $state<{ name: string; index: number } | null>(null)
  let list: HTMLUListElement
  let undoButton: HTMLButtonElement

  function remove(name: string, verb: string) {
    const index = files.findIndex((file) => file.name === name)
    removed = { name, index }
    files = files.filter((file) => file.name !== name)
    status = `${verb} ${name}`
    // The row is gone: focus goes to the next row's Trigger, else the previous one's, else Undo.
    setTimeout(() => {
      const triggers = list.querySelectorAll<HTMLElement>('.swipe-actions-trigger')
      const next = triggers[Math.min(index, triggers.length - 1)] ?? undoButton
      next.focus()
    })
  }

  function undo() {
    const last = removed
    if (!last) return
    const next = files.slice()
    next.splice(last.index, 0, FILES.find((file) => file.name === last.name)!)
    files = next
    removed = null
    status = `Restored ${last.name}`
  }
</script>

<div class="stack">
<ul bind:this={list} class="swipe-actions-list" aria-label="Files">
  {#each files as file (file.name)}
    <li>
      <SwipeActions.Root class="swipe-actions" {...play('Root')}>
        <SwipeActions.Actions side="start" class="swipe-actions-actions" {...play('Actions')}>
          <SwipeActions.Action
            class="swipe-actions-action"
            onclick={() => (status = `Pinned ${file.name}`)}
            {...play('Action')}
          >
            Pin
          </SwipeActions.Action>
        </SwipeActions.Actions>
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
            onclick={() => remove(file.name, 'Archived')}
            {...play('Action')}
          >
            Archive
          </SwipeActions.Action>
          <SwipeActions.Action
            class="swipe-actions-action swipe-actions-danger"
            fullSwipe
            onclick={() => remove(file.name, 'Deleted')}
            {...play('Action')}
          >
            Delete
          </SwipeActions.Action>
        </SwipeActions.Actions>
      </SwipeActions.Root>
    </li>
  {/each}
</ul>
<div class="swipe-actions-bar">
  <p class="muted" role="status">{status}</p>
  <button
    bind:this={undoButton}
    type="button"
    class="swipe-actions-button"
    disabled={!removed}
    onclick={undo}
  >
    Undo
  </button>
</div>
</div>
