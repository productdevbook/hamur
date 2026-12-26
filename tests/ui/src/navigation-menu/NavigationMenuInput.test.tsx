import { expect, it } from 'vitest'
import { NavigationMenu } from '@base-ui/react/navigation-menu'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { createRenderer } from '#test-utils'

const { render } = createRenderer()

it('ignores a composing arrow on the trigger', async () => {
  await render(
    <NavigationMenu.Root>
      <NavigationMenu.List>
        <NavigationMenu.Item value="one">
          <NavigationMenu.Trigger>Open</NavigationMenu.Trigger>
          <NavigationMenu.Content>One</NavigationMenu.Content>
        </NavigationMenu.Item>
      </NavigationMenu.List>
    </NavigationMenu.Root>,
  )
  const trigger = screen.getByText('Open')
  await act(async () => trigger.focus())
  expect(await fireEvent.keyDown(trigger, { key: 'ArrowDown', isComposing: true })).toBe(true)
  expect(trigger).not.toHaveAttribute('aria-expanded', 'true')
})

it.each(['radio', 'range'])('leaves ArrowDown to a %s in the popup', async (type) => {
  const { user } = await render(
    <NavigationMenu.Root>
      <NavigationMenu.List>
        <NavigationMenu.Item value="one">
          <NavigationMenu.Trigger>Open</NavigationMenu.Trigger>
          <NavigationMenu.Content>
            <NavigationMenu.Link href="#one">One</NavigationMenu.Link>
            <input type={type} data-testid="field" />
            <NavigationMenu.Link href="#two">Two</NavigationMenu.Link>
          </NavigationMenu.Content>
        </NavigationMenu.Item>
      </NavigationMenu.List>
      <NavigationMenu.Portal>
        <NavigationMenu.Positioner>
          <NavigationMenu.Popup>
            <NavigationMenu.Viewport />
          </NavigationMenu.Popup>
        </NavigationMenu.Positioner>
      </NavigationMenu.Portal>
    </NavigationMenu.Root>,
  )
  await user.click(screen.getByText('Open'))
  const field = screen.getByTestId('field')
  await act(async () => field.focus())
  const event = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
  await fireEvent(field, event)
  expect(event.defaultPrevented).toBe(false)
  expect(field).toHaveFocus()
})
