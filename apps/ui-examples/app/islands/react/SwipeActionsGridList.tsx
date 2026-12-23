import { useState } from 'react'
import { GridList } from '@hamur/ui-react/grid-list'
import { SwipeActions } from '@hamur/ui-react/swipe-actions'
import { play } from './_play'

const FILES = [
  { name: 'Report.pdf', details: '2.4 MB, edited today' },
  { name: 'Invoice.pdf', details: '180 KB, edited yesterday' },
  { name: 'Notes.md', details: '12 KB, edited Monday' },
]

export default function SwipeActionsGridListExample() {
  const [files, setFiles] = useState(FILES)
  const [last, setLast] = useState('none')
  return (
    <div className="stack">
      <GridList.Root className="swipe-actions-list" aria-label="Files">
        {files.map((file) => (
          <GridList.Item key={file.name}
            value={file.name}
            className="swipe-actions-item"
            onAction={() => setLast(`Opened ${file.name}`)}
          >
            <GridList.ItemContent>
              <SwipeActions.Root className="swipe-actions" {...play('Root')}>
                <SwipeActions.Content className="swipe-actions-content" {...play('Content')}>
                  <span className="swipe-actions-body">
                    <span className="swipe-actions-name">{file.name}</span>
                    <span className="swipe-actions-detail">{file.details}</span>
                  </span>
                  <SwipeActions.Trigger
                    className="swipe-actions-trigger"
                    aria-label={`Actions for ${file.name}`}
                    {...play('Trigger')}
                  >
                    More
                  </SwipeActions.Trigger>
                </SwipeActions.Content>
                <SwipeActions.Actions className="swipe-actions-actions" {...play('Actions')}>
                  <SwipeActions.Action
                    className="swipe-actions-action"
                    onClick={() => setLast(`Shared ${file.name}`)}
                    {...play('Action')}
                  >
                    Share
                  </SwipeActions.Action>
                  <SwipeActions.Action
                    className="swipe-actions-action swipe-actions-danger"
                    onClick={() => {
                      setFiles(files.filter((other) => other.name !== file.name))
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
        ))}
      </GridList.Root>
      <p className="muted">Last action: {last}</p>
    </div>
  )
}
