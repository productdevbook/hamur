import { createSignal, For } from 'solid-js'
import { GridList } from '@hamur/ui-solid/grid-list'
import { play } from './_play'

interface File {
  value: string
  name: string
  details: string
}

const initial: File[] = [
  { value: 'report', name: 'Report.pdf', details: '2.4 MB, edited today' },
  { value: 'invoice', name: 'Invoice.pdf', details: '180 KB, edited yesterday' },
  { value: 'notes', name: 'Notes.md', details: '12 KB, edited Monday' },
  { value: 'photo', name: 'Photo.jpg', details: '3.1 MB, edited last week' },
]

export default function GridListExample() {
  const [files, setFiles] = createSignal(initial)
  const [last, setLast] = createSignal('none')
  return (
    <div class="stack">
      <GridList.Root
        class="grid-list"
        aria-label="Files"
        selectable
        defaultValue="report"
        {...play('Root')}
      >
        <For each={files()}>
          {(file) => (
            <GridList.Item
              value={file.value}
              class="grid-list-item"
              onAction={() => setLast(`Opened ${file.name}`)}
              {...play('Item')}
            >
              <GridList.ItemContent class="grid-list-cell" {...play('ItemContent')}>
                <span class="grid-list-body">
                  <GridList.ItemText class="grid-list-text" {...play('ItemText')}>
                    {file.name}
                  </GridList.ItemText>
                  <GridList.ItemDescription
                    class="grid-list-description"
                    {...play('ItemDescription')}
                  >
                    {file.details}
                  </GridList.ItemDescription>
                </span>
                <button
                  type="button"
                  class="grid-list-action"
                  onClick={() => setLast(`Shared ${file.name}`)}
                >
                  Share
                </button>
                <button
                  type="button"
                  class="grid-list-action"
                  aria-label={`Delete ${file.name}`}
                  onClick={() => {
                    setFiles((previous) => previous.filter((f) => f.value !== file.value))
                    setLast(`Deleted ${file.name}`)
                  }}
                >
                  Delete
                </button>
              </GridList.ItemContent>
            </GridList.Item>
          )}
        </For>
        <GridList.Empty class="grid-list-empty" {...play('Empty')}>
          No files
        </GridList.Empty>
      </GridList.Root>
      <p class="muted">Last action: {last()}</p>
    </div>
  )
}
