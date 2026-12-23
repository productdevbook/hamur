import { useRef, useState } from 'react'
import { SwipeActions } from '@hamur/ui-react/swipe-actions'
import { play } from './_play'

const FILES = [
  { name: 'Report.pdf', details: '2.4 MB, edited today' },
  { name: 'Invoice.pdf', details: '180 KB, edited yesterday' },
  { name: 'Notes.md', details: '12 KB, edited Monday' },
]

export default function SwipeActionsExample() {
  const [files, setFiles] = useState(FILES)
  const [status, setStatus] = useState('Swipe a row, or press More')
  const [removed, setRemoved] = useState<{ name: string; index: number } | null>(null)
  const list = useRef<HTMLUListElement>(null)
  const undoButton = useRef<HTMLButtonElement>(null)

  const remove = (name: string, verb: string) => {
    const index = files.findIndex((file) => file.name === name)
    setRemoved({ name, index })
    setFiles(files.filter((file) => file.name !== name))
    setStatus(`${verb} ${name}`)
    // The row is gone: focus goes to the next row's Trigger, else the previous one's, else Undo.
    setTimeout(() => {
      const triggers = list.current!.querySelectorAll<HTMLElement>('.swipe-actions-trigger')
      const next = triggers[Math.min(index, triggers.length - 1)] ?? undoButton.current
      next?.focus()
    })
  }

  const undo = () => {
    const last = removed
    if (!last) return
    const restored = FILES.find((file) => file.name === last.name)!
    const next = files.slice()
    next.splice(last.index, 0, restored)
    setFiles(next)
    setRemoved(null)
    setStatus(`Restored ${last.name}`)
  }

  return (
    <div className="stack">
      <ul ref={list} className="swipe-actions-list" aria-label="Files">
        {files.map((file) => (
          <li key={file.name}>
            <SwipeActions.Root className="swipe-actions" {...play('Root')}>
              <SwipeActions.Actions side="start" className="swipe-actions-actions" {...play('Actions')}>
                <SwipeActions.Action
                  className="swipe-actions-action"
                  onClick={() => setStatus(`Pinned ${file.name}`)}
                  {...play('Action')}
                >
                  Pin
                </SwipeActions.Action>
              </SwipeActions.Actions>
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
                  onClick={() => remove(file.name, 'Archived')}
                  {...play('Action')}
                >
                  Archive
                </SwipeActions.Action>
                <SwipeActions.Action
                  className="swipe-actions-action swipe-actions-danger"
                  fullSwipe
                  onClick={() => remove(file.name, 'Deleted')}
                  {...play('Action')}
                >
                  Delete
                </SwipeActions.Action>
              </SwipeActions.Actions>
            </SwipeActions.Root>
          </li>
        ))}
      </ul>
      <div className="swipe-actions-bar">
        <p className="muted" role="status">
          {status}
        </p>
        <button
          ref={undoButton}
          type="button"
          className="swipe-actions-button"
          disabled={!removed}
          onClick={undo}
        >
          Undo
        </button>
      </div>
    </div>
  )
}
