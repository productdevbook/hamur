import { expect, it } from 'vitest'
import { Menu } from '@base-ui/react/menu'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { createRenderer } from '#test-utils'

const { render } = createRenderer()

it.each(['radio', 'range'])('leaves ArrowDown to a %s in the popup', async (type) => {
  const { user } = await render(
    <Menu.Root>
      <Menu.Trigger>Open</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>
            <Menu.Item>One</Menu.Item>
            <input type={type} data-testid="field" />
            <Menu.Item>Two</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>,
  )
  await user.click(screen.getByText('Open'))
  const field = screen.getByTestId('field')
  await act(async () => field.focus())
  const event = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
  await fireEvent(field, event)
  expect(event.defaultPrevented).toBe(false)
  expect(field).toHaveFocus()
})
