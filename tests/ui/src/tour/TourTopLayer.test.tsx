import { describe, expect, it } from 'vitest'
import { Tour } from '@base-ui/react/tour'
import { screen, waitFor } from '@mui/internal-test-utils'
import { createRenderer, isJSDOM } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

const STEPS = [{ id: 'one', target: '[data-testid="trigger"]' }]

const { render } = createRenderer()

topLayerConformanceTests({
  render,
  parts: Tour,
  name: 'Tour',
  positioned: true,
  root: (props, children) => (
    <Tour.Root steps={STEPS} {...props}>
      {children}
    </Tour.Root>
  ),
  outsidePress: false,
  nested: false,
  focus: false,
})

describe.skipIf(isJSDOM)('<Tour /> in the top layer, a centered step', () => {
  it.each([
    { name: 'the Portal path', portal: true },
    { name: 'in place', portal: false },
  ])('centers the Positioner in the viewport, on $name', async ({ portal }) => {
    const positioner = (
      <Tour.Positioner data-testid="positioner">
        <Tour.Popup style={{ width: 120, height: 80 }}>Welcome</Tour.Popup>
      </Tour.Positioner>
    )
    await render(
      <div style={{ overflow: 'hidden', transform: 'translateX(0)', width: 60, height: 24 }}>
        <Tour.Root steps={[{ id: 'intro' }]} defaultOpen>
          {portal ? <Tour.Portal>{positioner}</Tour.Portal> : positioner}
        </Tour.Root>
      </div>,
    )
    const element = screen.getByTestId('positioner')
    await waitFor(() => {
      expect(element).toBeVisible()
    })
    expect(element.matches(':popover-open')).toBe(!portal)
    const box = element.getBoundingClientRect()
    expect(Math.abs(box.left + box.width / 2 - window.innerWidth / 2)).toBeLessThan(2)
    expect(Math.abs(box.top + box.height / 2 - window.innerHeight / 2)).toBeLessThan(2)
    expect(getComputedStyle(element).borderTopWidth).toBe('0px')
  })
})
