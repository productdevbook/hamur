import { describe, expect, it } from 'vitest'
import { Select } from '@base-ui/react/select'
import { screen, waitFor } from '@mui/internal-test-utils'
import { createRenderer, isJSDOM } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

const { render } = createRenderer()

topLayerConformanceTests({
  render,
  parts: Select,
  name: 'Select',
  positioned: true,
  positionerProps: { alignItemWithTrigger: false },
  close: (testId, parts) => (
    <parts.Item value="close" data-testid={testId}>
      Close
    </parts.Item>
  ),
  closeReason: 'item-press',
  nested: false,
  initialFocus: false,
  triggerRole: 'combobox',
})

const center = (target: Element) => {
  const box = target.getBoundingClientRect()
  return box.top + box.height / 2
}

describe.skipIf(isJSDOM)('<Select /> in the top layer with alignItemWithTrigger', () => {
  it.each([
    { name: 'the Portal path', portal: true },
    { name: 'in place', portal: false },
  ])('places the selected item over the trigger, on $name', async ({ portal }) => {
    const positioner = (
      <Select.Positioner data-testid="positioner">
        <Select.Popup>
          {['a', 'b', 'c'].map((value) => (
            <Select.Item key={value} value={value} style={{ height: 24 }}>
              <Select.ItemText data-testid={`text-${value}`}>{value}</Select.ItemText>
            </Select.Item>
          ))}
        </Select.Popup>
      </Select.Positioner>
    )
    const { user } = await render(
      <div
        style={{
          overflow: 'hidden',
          transform: 'translateX(0)',
          width: 120,
          height: 24,
          margin: 120,
        }}
      >
        <Select.Root defaultValue="b">
          <Select.Trigger data-testid="trigger" style={{ height: 24 }}>
            <Select.Value />
          </Select.Trigger>
          {portal ? <Select.Portal>{positioner}</Select.Portal> : positioner}
        </Select.Root>
      </div>,
    )
    await user.click(screen.getByTestId('trigger'))

    const element = screen.getByTestId('positioner')
    await waitFor(() => {
      expect(element).toHaveAttribute('data-side', 'none')
    })
    await waitFor(() => {
      expect(
        Math.abs(center(screen.getByTestId('text-b')) - center(screen.getByTestId('trigger'))),
      ).toBeLessThan(2)
    })
    expect(element.matches(':popover-open')).toBe(!portal)
    const computed = getComputedStyle(element)
    expect(computed.borderTopWidth).toBe('0px')
    expect(computed.paddingTop).toBe('0px')
    expect(computed.backgroundColor).toBe('rgba(0, 0, 0, 0)')
  })
})
