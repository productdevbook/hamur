import { Popover } from '@hamur/ui-solid/popover'
import { play } from '../play'

export default function PopoverExample() {
  return (
    <Popover.Root {...play('Root')}>
      <Popover.Trigger class="button" {...play('Trigger')}>
        Notifications
      </Popover.Trigger>
      <Popover.Portal {...play('Portal')}>
        <Popover.Positioner sideOffset={8} {...play('Positioner')}>
          <Popover.Popup class="popover" {...play('Popup')}>
            <Popover.Arrow class="arrow" {...play('Arrow')} />
            <Popover.Title class="popover-title" {...play('Title')}>
              Notifications
            </Popover.Title>
            <Popover.Description class="muted" {...play('Description')}>
              You are all caught up.
            </Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
