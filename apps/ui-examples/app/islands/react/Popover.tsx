import { Popover } from '@hamur/ui-react/popover'
import { play } from './_play'

export default function PopoverExample() {
  return (
    <Popover.Root {...play('Root')}>
      <Popover.Trigger className="button" {...play('Trigger')}>
        Notifications
      </Popover.Trigger>
      <Popover.Portal {...play('Portal')}>
        <Popover.Positioner sideOffset={8} {...play('Positioner')}>
          <Popover.Popup className="popover" {...play('Popup')}>
            <Popover.Arrow className="arrow" {...play('Arrow')} />
            <Popover.Title className="popover-title" {...play('Title')}>
              Notifications
            </Popover.Title>
            <Popover.Description className="muted" {...play('Description')}>
              You are all caught up.
            </Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
