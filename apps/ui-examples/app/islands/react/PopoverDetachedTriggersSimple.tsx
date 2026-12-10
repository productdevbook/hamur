import { Popover } from '@hamur/ui-react/popover'

const demoPopover = Popover.createHandle()

export default function PopoverDetachedTriggersSimpleExample() {
  return (
    <>
      <Popover.Trigger className="button" handle={demoPopover}>
        Notifications
      </Popover.Trigger>

      <Popover.Root handle={demoPopover}>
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
    </>
  )
}
