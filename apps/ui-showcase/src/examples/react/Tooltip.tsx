import { Tooltip } from '@hamur/ui-react/tooltip'
import { play } from '../play'

export default function TooltipExample() {
  return (
    <Tooltip.Provider {...play('Provider')}>
      <Tooltip.Root {...play('Root')}>
        <Tooltip.Trigger className="button" aria-label="Bold" {...play('Trigger')}>
          B
        </Tooltip.Trigger>
        <Tooltip.Portal {...play('Portal')}>
          <Tooltip.Positioner sideOffset={8} {...play('Positioner')}>
            <Tooltip.Popup className="tooltip" {...play('Popup')}>
              <Tooltip.Arrow className="arrow" {...play('Arrow')} />
              Bold
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  )
}
