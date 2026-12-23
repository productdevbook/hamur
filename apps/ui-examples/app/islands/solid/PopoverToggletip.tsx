import { Popover } from '@hamur/ui-solid/popover'

export default function PopoverToggletipExample() {
  return (
    <div class="toggletip-line">
      <span>Billing date</span>
      <Popover.Root announce>
        <Popover.Trigger class="button toggletip-button" aria-label="More about billing">
          i
        </Popover.Trigger>
        <Popover.Positioner sideOffset={8}>
          <Popover.Popup class="popover toggletip-note">
            <Popover.Arrow class="arrow" />
            Charged on the first of each month.
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Root>
    </div>
  )
}
