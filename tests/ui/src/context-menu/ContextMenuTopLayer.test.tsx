import { describe, expect, it } from 'vitest'
import { ContextMenu } from '@base-ui/react/context-menu'
import { fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import { createRenderer, isJSDOM } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

const { render } = createRenderer()

topLayerConformanceTests({
  render,
  parts: ContextMenu,
  name: 'ContextMenu',
  positioned: true,
  open: async (_, trigger) => {
    const box = trigger.getBoundingClientRect()
    fireEvent.contextMenu(trigger, { clientX: box.left + 2, clientY: box.top + 2 })
  },
  close: (testId, parts) => <parts.Item data-testid={testId}>Close</parts.Item>,
  closeReason: 'item-press',
  nested: { ...ContextMenu, Root: ContextMenu.SubmenuRoot, Trigger: ContextMenu.SubmenuTrigger },
  innerPositionerProps: { side: 'top', sideOffset: -30 },
  // A submenu opens on hover; one still under the pointer after Escape opens once entered again.
  openNested: async (user, trigger) => {
    await user.unhover(trigger)
    await user.hover(trigger)
  },
  focus: false,
})

describe.skipIf(isJSDOM)('<ContextMenu /> in the top layer at the pointer', () => {
  it.each([
    { name: 'the Portal path', portal: true },
    { name: 'in place', portal: false },
  ])('opens its Positioner at the pointer, on $name', async ({ portal }) => {
    const positioner = (
      <ContextMenu.Positioner data-testid="positioner">
        <ContextMenu.Popup style={{ width: 80, height: 40 }}>
          <ContextMenu.Item>Item</ContextMenu.Item>
        </ContextMenu.Popup>
      </ContextMenu.Positioner>
    )
    await render(
      <div style={{ overflow: 'hidden', transform: 'translateX(0)', width: 200, height: 100 }}>
        <ContextMenu.Root>
          <ContextMenu.Trigger data-testid="trigger" style={{ width: 200, height: 100 }}>
            Area
          </ContextMenu.Trigger>
          {portal ? <ContextMenu.Portal>{positioner}</ContextMenu.Portal> : positioner}
        </ContextMenu.Root>
      </div>,
    )
    const box = screen.getByTestId('trigger').getBoundingClientRect()
    fireEvent.contextMenu(screen.getByTestId('trigger'), {
      clientX: box.left + 150,
      clientY: box.top + 80,
    })

    const element = await screen.findByTestId('positioner')
    // The menu opens a few pixels off the pointer on both paths (its own offsets).
    await waitFor(() => {
      expect(Math.abs(element.getBoundingClientRect().left - (box.left + 150))).toBeLessThan(8)
    })
    expect(Math.abs(element.getBoundingClientRect().top - (box.top + 80))).toBeLessThan(8)
    expect(element.matches(':popover-open')).toBe(!portal)
  })
})
