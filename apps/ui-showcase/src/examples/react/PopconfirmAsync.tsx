import * as React from 'react'
import { Popconfirm } from '@hamur/ui-react/popconfirm'
import { play } from '../play'

export default function PopconfirmAsyncExample() {
  const [status, setStatus] = React.useState('Nothing deleted yet')
  const remove = () =>
    new Promise<void>((resolve) => {
      setTimeout(() => {
        setStatus('Deleted')
        resolve()
      }, 1200)
    })
  return (
    <div className="stack">
      <Popconfirm.Root {...play('Root', { onConfirm: remove })}>
        <Popconfirm.Trigger className="button danger" {...play('Trigger')}>
          Delete
        </Popconfirm.Trigger>
        <Popconfirm.Portal {...play('Portal')}>
          <Popconfirm.Positioner sideOffset={8} {...play('Positioner')}>
            <Popconfirm.Popup className="popover" {...play('Popup')}>
              <Popconfirm.Arrow className="arrow" {...play('Arrow')} />
              <Popconfirm.Title className="popover-title" {...play('Title')}>
                Delete this item?
              </Popconfirm.Title>
              <Popconfirm.Description className="muted" {...play('Description')}>
                Deleting takes a moment. You can still cancel.
              </Popconfirm.Description>
              <div className="actions">
                <Popconfirm.Cancel className="button" {...play('Cancel')}>
                  Cancel
                </Popconfirm.Cancel>
                <Popconfirm.Confirm className="button danger" {...play('Confirm')}>
                  Delete
                </Popconfirm.Confirm>
              </div>
            </Popconfirm.Popup>
          </Popconfirm.Positioner>
        </Popconfirm.Portal>
      </Popconfirm.Root>
      <p className="muted">{status}</p>
    </div>
  )
}
