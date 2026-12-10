import { Popover } from '@hamur/ui-solid/popover'

export default function PopoverOpenOnHoverExample() {
  return (
    <Popover.Root>
      <Popover.Trigger openOnHover class="button">
        Notifications
      </Popover.Trigger>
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
  )
}
