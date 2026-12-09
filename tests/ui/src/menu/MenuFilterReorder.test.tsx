import { describe, expect, it } from 'vitest'
import { Menu } from '@base-ui/react/menu'
import { createRenderer } from '#test-utils'
import { screen, waitFor } from '@mui/internal-test-utils'

/**
 * A reorder of the items under a filter with an empty query (BN-618, from BN-601): the bound items
 * move without any item binding or releasing, so the highlight on one of them must be cleared
 * rather than left on whichever item took its place. Written once in the neutral form.
 */

function Results(props: { items: string[] }) {
  return (
    <Menu.FilterProvider>
      <Menu.Root defaultOpen>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Input aria-label="Filter actions" />
              <Menu.List>
                {props.items.map((item) => (
                  <Menu.Item key={item}>{item}</Menu.Item>
                ))}
              </Menu.List>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </Menu.FilterProvider>
  )
}

describe('Menu filter list reorder', () => {
  const { render } = createRenderer()

  it('clears a stale highlight when items change with an empty query', async () => {
    const { user, setProps } = await render(<Results items={['A', 'B']} />)
    const input = screen.getByRole('searchbox', { name: 'Filter actions' })
    await waitFor(() => {
      expect(input).toHaveFocus()
    })

    await user.keyboard('[ArrowDown][ArrowDown]')
    expect(input).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('menuitem', { name: 'B' }).id,
    )

    await setProps({ items: ['B', 'A'] })

    await waitFor(() => {
      expect(input).not.toHaveAttribute('aria-activedescendant')
    })
  })
})
