import { Tooltip } from '@hamur/ui-solid/tooltip'
import { play } from '../play'

export default function TooltipExample() {
  return (
    <Tooltip.Provider {...play('Provider')}>
      <Tooltip.Root {...play('Root')}>
        <Tooltip.Trigger class="button" aria-label="Bold" {...play('Trigger')}>
          B
        </Tooltip.Trigger>
        <Tooltip.Portal {...play('Portal')}>
          <Tooltip.Positioner sideOffset={8} {...play('Positioner')}>
            <Tooltip.Popup class="tooltip" {...play('Popup')}>
              <Tooltip.Arrow class="arrow" {...play('Arrow')} />
              Bold
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  )
}
