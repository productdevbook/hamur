import { describe, expect, it } from 'vitest'
import { Tooltip } from '@base-ui/react/tooltip'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import { createRenderer, isJSDOM } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

const { render } = createRenderer()

topLayerConformanceTests({
  render,
  parts: Tooltip,
  name: 'Tooltip',
  positioned: true,
  trigger: (testId, parts) => (
    <parts.Trigger data-testid={testId} delay={0} closeDelay={0}>
      Open
    </parts.Trigger>
  ),
  open: async (user, trigger) => {
    await user.unhover(trigger)
    await user.hover(trigger)
  },
  openReason: 'trigger-hover',
  outsidePress: false,
  close: null,
  nested: false,
  focus: false,
})

const paths = [
  { name: 'the Portal path', portal: true },
  { name: 'in place', portal: false },
]

function Instance(props: { portal: boolean }) {
  const positioner = (
    <Tooltip.Positioner data-testid="positioner">
      <Tooltip.Popup data-testid="popup" style={{ width: 80, height: 40 }}>
        Content
      </Tooltip.Popup>
    </Tooltip.Positioner>
  )
  return (
    <div style={{ overflow: 'hidden', transform: 'translateX(0)', width: 80, height: 24 }}>
      <Tooltip.Root>
        <Tooltip.Trigger data-testid="trigger" delay={0} closeDelay={200}>
          Open
        </Tooltip.Trigger>
        {props.portal ? <Tooltip.Portal>{positioner}</Tooltip.Portal> : positioner}
      </Tooltip.Root>
    </div>
  )
}

describe.skipIf(isJSDOM)('<Tooltip /> in the top layer, hover and focus (WCAG 1.4.13)', () => {
  it.each(paths)('opens on hover and stays open over its popup, on $name', async ({ portal }) => {
    const { user } = await render(<Instance portal={portal} />)
    await user.hover(screen.getByTestId('trigger'))
    await waitFor(() => {
      expect(screen.getByTestId('popup')).toBeVisible()
    })
    expect(screen.getByTestId('positioner').matches(':popover-open')).toBe(!portal)

    await user.hover(screen.getByTestId('popup'))
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)))

    expect(screen.getByTestId('popup')).toBeVisible()
    expect(screen.getByTestId('trigger')).toHaveAttribute('data-popup-open')
  })

  it.each(paths)('opens on focus and closes on Escape, on $name', async ({ portal }) => {
    const { user } = await render(<Instance portal={portal} />)
    await user.keyboard('[Tab]')
    expect(screen.getByTestId('trigger')).toHaveFocus()
    await waitFor(() => {
      expect(screen.getByTestId('popup')).toBeVisible()
    })
    expect(screen.getByTestId('positioner').matches(':popover-open')).toBe(!portal)

    await user.keyboard('[Escape]')

    await waitFor(() => {
      expect(screen.getByTestId('trigger')).not.toHaveAttribute('data-popup-open')
    })
    expect(screen.getByTestId('trigger')).toHaveFocus()
  })
})
