import { createSignal, For } from 'solid-js'
import { SwipeActions } from '@hamur/ui-solid/swipe-actions'
import { play } from './_play'

const FILES = [
  { name: 'Report.pdf', details: '2.4 MB, edited today' },
  { name: 'Invoice.pdf', details: '180 KB, edited yesterday' },
  { name: 'Notes.md', details: '12 KB, edited Monday' },
]

export default function SwipeActionsExample() {
  const [files, setFiles] = createSignal(FILES)
  const [status, setStatus] = createSignal('Swipe a row, or press More')
  const [removed, setRemoved] = createSignal<{ name: string; index: number } | null>(null)
  let list!: HTMLUListElement
  let undoButton!: HTMLButtonElement

  const remove = (name: string, verb: string) => {
    const index = files().findIndex((file) => file.name === name)
    setRemoved({ name, index })
    setFiles(files().filter((file) => file.name !== name))
    setStatus(`${verb} ${name}`)
    // The row is gone: focus goes to the next row's Trigger, else the previous one's, else Undo.
    setTimeout(() => {
      const triggers = list.querySelectorAll<HTMLElement>('.swipe-actions-trigger')
      const next = triggers[Math.min(index, triggers.length - 1)] ?? undoButton
      next.focus()
    })
  }

  const undo = () => {
    const last = removed()
    if (!last) return
    const restored = FILES.find((file) => file.name === last.name)!
    const next = files().slice()
    next.splice(last.index, 0, restored)
    setFiles(next)
    setRemoved(null)
    setStatus(`Restored ${last.name}`)
  }

  return (
    <div class="stack">
      <ul ref={list} class="swipe-actions-list" aria-label="Files">
        <For each={files()}>
          {(file) => (
          <li>
            <SwipeActions.Root class="swipe-actions" {...play('Root')}>
              <SwipeActions.Actions side="start" class="swipe-actions-actions" {...play('Actions')}>
                <SwipeActions.Action
                  class="swipe-actions-action"
                  onClick={() => setStatus(`Pinned ${file.name}`)}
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
                  onClick={() => remove(file.name, 'Archived')}
                  {...play('Action')}
                >
                  Archive
                </SwipeActions.Action>
                <SwipeActions.Action
                  class="swipe-actions-action swipe-actions-danger"
                  fullSwipe
                  onClick={() => remove(file.name, 'Deleted')}
                  {...play('Action')}
                >
                  Delete
                </SwipeActions.Action>
              </SwipeActions.Actions>
            </SwipeActions.Root>
          </li>
          )}
        </For>
      </ul>
      <div class="swipe-actions-bar">
        <p class="muted" role="status">
          {status()}
        </p>
        <button
          ref={undoButton}
          type="button"
          class="swipe-actions-button"
          disabled={!removed()}
          onClick={undo}
        >
          Undo
        </button>
      </div>
    </div>
  )
}
