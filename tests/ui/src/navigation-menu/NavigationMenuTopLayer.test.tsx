import { describe, expect, it } from 'vitest'
import { NavigationMenu } from '@base-ui/react/navigation-menu'
import { screen, waitFor } from '@mui/internal-test-utils'
import { createRenderer, isJSDOM } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

const { render } = createRenderer()

topLayerConformanceTests({
  render,
  parts: NavigationMenu,
  name: 'NavigationMenu',
  positioned: true,
  close: null,
  nested: false,
  focus: false,
  outsideReason: 'focus-out',
  change: { prop: 'onValueChange', opened: (value) => value != null },
  instance: ({ prefix, portal, rootProps, positionerProps, popupProps, children }) => {
    const placed = (
      <NavigationMenu.Positioner {...positionerProps}>
        <NavigationMenu.Popup {...popupProps}>
          <NavigationMenu.Viewport />
        </NavigationMenu.Popup>
      </NavigationMenu.Positioner>
    )
    return (
      <NavigationMenu.Root {...rootProps}>
        <NavigationMenu.List>
          <NavigationMenu.Item value="one">
            <NavigationMenu.Trigger data-testid={`${prefix}trigger`}>Open</NavigationMenu.Trigger>
            <NavigationMenu.Content>{children}</NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        {portal ? <NavigationMenu.Portal>{placed}</NavigationMenu.Portal> : placed}
      </NavigationMenu.Root>
    )
  },
})

const item = (id: string) => (
  <NavigationMenu.Item value={id}>
    <NavigationMenu.Trigger data-testid={`trigger-${id}`}>{id}</NavigationMenu.Trigger>
    <NavigationMenu.Content data-testid={`content-${id}`} style={{ width: 100, height: 40 }}>
      <NavigationMenu.Link href={`#${id}`}>{id} link</NavigationMenu.Link>
    </NavigationMenu.Content>
  </NavigationMenu.Item>
)

describe.skipIf(isJSDOM)('<NavigationMenu /> Viewport in the top layer', () => {
  it.each([
    { name: 'the Portal path', portal: true },
    { name: 'in place', portal: false },
  ])('shows the content of the active item in the Viewport, on $name', async ({ portal }) => {
    const placed = (
      <NavigationMenu.Positioner data-testid="positioner">
        <NavigationMenu.Popup>
          <NavigationMenu.Viewport data-testid="viewport" />
        </NavigationMenu.Popup>
      </NavigationMenu.Positioner>
    )
    const { user } = await render(
      <div
        data-testid="clip"
        style={{ overflow: 'hidden', transform: 'translateX(0)', width: 200, height: 24 }}
      >
        <NavigationMenu.Root>
          <NavigationMenu.List style={{ display: 'flex' }}>
            {item('one')}
            {item('two')}
          </NavigationMenu.List>
          {portal ? <NavigationMenu.Portal>{placed}</NavigationMenu.Portal> : placed}
        </NavigationMenu.Root>
      </div>,
    )
    await user.click(screen.getByTestId('trigger-one'))
    await waitFor(() => {
      expect(screen.getByTestId('viewport').contains(screen.getByTestId('content-one'))).toBe(true)
    })
    const positioner = screen.getByTestId('positioner')
    expect(positioner.matches(':popover-open')).toBe(!portal)
    expect(screen.getByTestId('clip').contains(positioner)).toBe(!portal)

    await user.hover(screen.getByTestId('trigger-two'))

    await waitFor(() => {
      expect(screen.getByTestId('viewport').contains(screen.getByTestId('content-two'))).toBe(true)
    })
    expect(positioner.matches(':popover-open')).toBe(!portal)
    const content = screen.getByTestId('content-two')
    const box = content.getBoundingClientRect()
    expect(
      content.contains(
        document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2),
      ),
    ).toBe(true)
  })
})
