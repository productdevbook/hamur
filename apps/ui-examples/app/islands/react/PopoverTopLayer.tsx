import { Popover } from '@hamur/ui-react/popover'

export default function PopoverTopLayerExample() {
  return (
    <div style={{ overflow: 'hidden', transform: 'translateZ(0)', padding: 8 }}>
      <Popover.Root>
        <Popover.Trigger className="button">Notifications</Popover.Trigger>
        <Popover.Positioner sideOffset={8}>
          <Popover.Popup className="popover">
            <Popover.Arrow className="arrow" />
            <Popover.Title className="popover-title">Notifications</Popover.Title>
            <Popover.Description className="muted">
              Written without a Portal, so it stays here and opens in the top layer.
            </Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Root>
    </div>
  )
}
