import * as React from 'react'
import { GridList } from '@hamur/ui-react/grid-list'
import { play } from '../play'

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
  const [files, setFiles] = React.useState(initial)
  const [last, setLast] = React.useState('none')
  return (
    <div className="stack">
      <GridList.Root
        className="grid-list"
        aria-label="Files"
        selectable
        defaultValue="report"
        {...play('Root')}
      >
        {files.map((file) => (
          <GridList.Item
            key={file.value}
            value={file.value}
            className="grid-list-item"
            onAction={() => setLast(`Opened ${file.name}`)}
            {...play('Item')}
          >
            <GridList.ItemContent className="grid-list-cell" {...play('ItemContent')}>
              <span className="grid-list-body">
                <GridList.ItemText className="grid-list-text" {...play('ItemText')}>
                  {file.name}
                </GridList.ItemText>
                <GridList.ItemDescription
                  className="grid-list-description"
                  {...play('ItemDescription')}
                >
                  {file.details}
                </GridList.ItemDescription>
              </span>
              <button
                type="button"
                className="grid-list-action"
                onClick={() => setLast(`Shared ${file.name}`)}
              >
                Share
              </button>
              <button
                type="button"
                className="grid-list-action"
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
        ))}
        <GridList.Empty className="grid-list-empty" {...play('Empty')}>
          No files
        </GridList.Empty>
      </GridList.Root>
      <p className="muted">Last action: {last}</p>
    </div>
  )
}
