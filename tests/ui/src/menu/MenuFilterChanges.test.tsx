import { describe, expect, it } from 'vitest'
import { Menu } from '@base-ui/react/menu'
import { createRenderer } from '#test-utils'
import { screen, waitFor } from '@mui/internal-test-utils'

function Actions(props: { external: boolean }) {
  return (
    <Menu.FilterProvider defaultValue="ren" filter={props.external ? null : undefined}>
      <Menu.Root defaultOpen>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Input aria-label="Filter actions" />
              <Menu.List>
                <Menu.Item>Rename</Menu.Item>
                <Menu.Item>Delete</Menu.Item>
              </Menu.List>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </Menu.FilterProvider>
  )
}

describe('Menu filtering', () => {
  const { render } = createRenderer()

  it('switches filtering off and on with an open query', async () => {
    const { setProps } = await render(<Actions external={false} />)
    const input = screen.getByRole('searchbox')
    const remove = () => screen.queryByRole('menuitem', { name: 'Delete' })
    await waitFor(() => expect(input).toHaveFocus())
    expect(remove()).toBe(null)
    await setProps({ external: true })
    await waitFor(() => expect(remove()).not.toBe(null))
    await setProps({ external: false })
    await waitFor(() => expect(remove()).toBe(null))
    expect(input).toHaveValue('ren')
    expect(input).toHaveFocus()
  })
})
