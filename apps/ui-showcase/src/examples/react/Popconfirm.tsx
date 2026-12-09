import { Popconfirm } from '@hamur/ui-react/popconfirm'
import { play } from '../play'

export default function PopconfirmExample() {
  return (
    <Popconfirm.Root {...play('Root')}>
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
              This cannot be undone.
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
  )
}
