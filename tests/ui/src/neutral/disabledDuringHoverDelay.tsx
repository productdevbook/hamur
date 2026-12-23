import * as React from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen } from '@mui/internal-test-utils'
import { createRenderer, resetBrowserPointer } from '#test-utils'
import { perform, realWait } from './timing'

const DELAY = 100

/** A Trigger that opens on hover and is disabled before its delay ends. */
export function disabledDuringHoverDelayTests(
  name: string,
  parts: Record<string, any>,
  triggerProps: Record<string, unknown> = {},
) {
  describe(`<${name}.Trigger /> hover delay`, () => {
    const { render } = createRenderer()

    beforeEach(resetBrowserPointer)

    function Hovered() {
      const [disabled, setDisabled] = React.useState(false)
      return (
        <div>
          <button type="button" data-testid="disable" onClick={() => setDisabled(true)}>
            Disable
          </button>
          <parts.Root>
            <parts.Trigger
              data-testid="trigger"
              delay={DELAY}
              disabled={disabled}
              {...triggerProps}
            >
              Trigger
            </parts.Trigger>
            <parts.Portal>
              <parts.Positioner>
                <parts.Popup data-testid="popup">Content</parts.Popup>
              </parts.Positioner>
            </parts.Portal>
          </parts.Root>
        </div>
      )
    }

    it.each([
      { title: 'opens after the delay', disable: false },
      { title: 'does not open when it is disabled before the delay ends', disable: true },
    ])('$title', async ({ disable }) => {
      await render(<Hovered />)
      const trigger = screen.getByTestId('trigger')
      expect(screen.queryByTestId('popup')).toBe(null)
      await perform(() => {
        fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
        fireEvent.mouseEnter(trigger)
        fireEvent.mouseMove(trigger, { movementX: 9 })
        if (disable) fireEvent.click(screen.getByTestId('disable'))
      })
      await realWait(DELAY * 3)
      expect(screen.queryByTestId('popup') === null).toBe(disable)
    })
  })
}
