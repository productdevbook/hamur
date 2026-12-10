import { Popover } from '@hamur/ui-react/popover'

export default function PopoverOpenOnHoverExample() {
  return (
    <Popover.Root>
      <Popover.Trigger openOnHover className="button">
        Notifications
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={8}>
          <Popover.Popup className="popover">
            <Popover.Arrow className="arrow" />
            <Popover.Title className="popover-title">Notifications</Popover.Title>
            <Popover.Description className="muted">
              You are all caught up. Good job!
            </Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
