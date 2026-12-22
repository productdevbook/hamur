import { Popover } from '@hamur/ui-react/popover'

export default function PopoverToggletipExample() {
  return (
    <div className="toggletip-line">
      <span>Billing date</span>
      <Popover.Root announce>
        <Popover.Trigger className="button toggletip-button" aria-label="More about billing">
          i
        </Popover.Trigger>
        <Popover.Positioner sideOffset={8}>
          <Popover.Popup className="popover toggletip-note">
            <Popover.Arrow className="arrow" />
            Charged on the first of each month.
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Root>
    </div>
  )
}
