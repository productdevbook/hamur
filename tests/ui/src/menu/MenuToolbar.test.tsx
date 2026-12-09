import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { Menu } from '@base-ui/react/menu'
import { Toolbar } from '@base-ui/react/toolbar'
import { createRenderer } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'

/**
 * A Menu whose trigger sits in a Toolbar (BN-622): the popup keeps the composite keys, so the
 * toolbar's roving focus does not take them from the open menu. Written once in the neutral form.
 */

describe('Menu inside a Toolbar', () => {
  const { render } = createRenderer()

  /** The popup is portaled into the toolbar, so its keys bubble to the toolbar in the DOM too. */
  function MenuInToolbar() {
    const [root, setRoot] = React.useState<HTMLElement | null>(null)
    return (
      <Toolbar.Root orientation="vertical">
        <Toolbar.Button>First</Toolbar.Button>
        <Menu.Root>
          <Menu.Trigger>Open</Menu.Trigger>
          {root ? (
            <Menu.Portal container={root}>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>One</Menu.Item>
                  <Menu.Item>Two</Menu.Item>
                  <Menu.Item>Three</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          ) : null}
        </Menu.Root>
        <Toolbar.Button>Last</Toolbar.Button>
        <div ref={setRoot} />
      </Toolbar.Root>
    )
  }

  it('moves the highlight on ArrowDown in the open popup and leaves the toolbar focus alone', async () => {
    const { user } = await render(<MenuInToolbar />)

    const trigger = screen.getByRole('button', { name: 'Open' })
    await act(async () => trigger.focus())
    await user.keyboard('[Enter]')
    const one = await screen.findByRole('menuitem', { name: 'One' })
    await waitFor(() => expect(one).toHaveFocus())

    await user.keyboard('[ArrowDown]')

    const two = screen.getByRole('menuitem', { name: 'Two' })
    await waitFor(() => expect(two).toHaveFocus())
    expect(two).toHaveAttribute('data-highlighted')
    expect(screen.getByRole('button', { name: 'Last' })).not.toHaveFocus()
    expect(screen.getByRole('menu')).toBeVisible()
  })
})
