import { describe, expect, it } from 'vitest'
import { Menu } from '@base-ui/react/menu'
import { Menubar } from '@base-ui/react/menubar'
import { screen, waitFor } from '@mui/internal-test-utils'
import { createRenderer, isJSDOM } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

const { render } = createRenderer()

topLayerConformanceTests({
  render,
  parts: Menu,
  name: 'Menu',
  positioned: true,
  root: (props, children, parts) =>
    parts === Menu ? (
      <Menubar>
        <Menu.Root {...props}>{children}</Menu.Root>
      </Menubar>
    ) : (
      <parts.Root {...props}>{children}</parts.Root>
    ),
  close: (testId, parts) => <parts.Item data-testid={testId}>Close</parts.Item>,
  closeReason: 'item-press',
  nested: { ...Menu, Root: Menu.SubmenuRoot, Trigger: Menu.SubmenuTrigger },
  innerPositionerProps: { side: 'top', sideOffset: -30 },
  // A submenu opens on hover; one still under the pointer after Escape opens once entered again.
  openNested: async (user, trigger) => {
    await user.unhover(trigger)
    await user.hover(trigger)
  },
  focus: false,
})

const isOpen = (element: Element) => element.matches(':popover-open')

const menu = (id: string) => (
  <Menu.Root>
    <Menu.Trigger data-testid={`${id}-trigger`}>{id}</Menu.Trigger>
    <Menu.Positioner data-testid={`${id}-positioner`}>
      <Menu.Popup data-testid={`${id}-popup`} style={{ width: 80, height: 40 }}>
        <Menu.Item>{id} item</Menu.Item>
      </Menu.Popup>
    </Menu.Positioner>
  </Menu.Root>
)

function Bar() {
  return (
    <div
      data-testid="clip"
      style={{ overflow: 'hidden', transform: 'translateX(0)', width: 200, height: 24 }}
    >
      <Menubar>
        {menu('file')}
        {menu('edit')}
      </Menubar>
    </div>
  )
}

describe.skipIf(isJSDOM)('<Menubar /> menus in the top layer', () => {
  it('opens each menu in place in the top layer, the next one hiding the one before', async () => {
    const { user } = await render(<Bar />)
    await user.click(screen.getByTestId('file-trigger'))
    await waitFor(() => {
      expect(isOpen(screen.getByTestId('file-positioner'))).toBe(true)
    })
    expect(screen.getByTestId('clip').contains(screen.getByTestId('file-positioner'))).toBe(true)

    await user.hover(screen.getByTestId('edit-trigger'))

    await waitFor(() => {
      expect(isOpen(screen.getByTestId('edit-positioner'))).toBe(true)
    })
    await waitFor(() => {
      expect(isOpen(screen.getByTestId('file-positioner'))).toBe(false)
    })
    const popup = screen.getByTestId('edit-popup')
    await waitFor(() => {
      const box = popup.getBoundingClientRect()
      expect(
        popup.contains(
          document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2),
        ),
      ).toBe(true)
    })
  })
})
