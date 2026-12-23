import { createSignal, For } from 'solid-js'
import { GridList } from '@hamur/ui-solid/grid-list'
import { SwipeActions } from '@hamur/ui-solid/swipe-actions'
import { play } from './_play'

const FILES = [
  { name: 'Report.pdf', details: '2.4 MB, edited today' },
  { name: 'Invoice.pdf', details: '180 KB, edited yesterday' },
  { name: 'Notes.md', details: '12 KB, edited Monday' },
]

export default function SwipeActionsGridListExample() {
  const [files, setFiles] = createSignal(FILES)
  const [last, setLast] = createSignal('none')
  return (
    <div class="stack">
      <GridList.Root class="swipe-actions-list" aria-label="Files">
        <For each={files()}>
          {(file) => (
          <GridList.Item
            value={file.name}
            class="swipe-actions-item"
            onAction={() => setLast(`Opened ${file.name}`)}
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
                    onClick={() => setLast(`Shared ${file.name}`)}
                    {...play('Action')}
                  >
                    Share
                  </SwipeActions.Action>
                  <SwipeActions.Action
                    class="swipe-actions-action swipe-actions-danger"
                    onClick={() => {
                      setFiles(files().filter((other) => other.name !== file.name))
                      setLast(`Deleted ${file.name}`)
                    }}
                    {...play('Action')}
                  >
                    Delete
                  </SwipeActions.Action>
                </SwipeActions.Actions>
              </SwipeActions.Root>
            </GridList.ItemContent>
          </GridList.Item>
          )}
        </For>
      </GridList.Root>
      <p class="muted">Last action: {last()}</p>
    </div>
  )
}
