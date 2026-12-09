import { Popover } from '@hamur/ui-solid/popover'

const demoPopover = Popover.createHandle()

export default function PopoverDetachedTriggersSimpleExample() {
  return (
    <>
      <Popover.Trigger class="button" handle={demoPopover}>
        Notifications
      </Popover.Trigger>

      <Popover.Root handle={demoPopover}>
        <Popover.Portal>
          <Popover.Positioner sideOffset={8}>
            <Popover.Popup class="popover">
              <Popover.Arrow class="arrow" />
              <Popover.Title class="popover-title">Notifications</Popover.Title>
              <Popover.Description class="muted">
                You are all caught up. Good job!
              </Popover.Description>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  )
}
