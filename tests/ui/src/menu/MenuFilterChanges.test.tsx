import { describe, expect, it } from 'vitest'
import { Menu } from '@base-ui/react/menu'
import { createRenderer } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'

function Actions(props: { external: boolean; action?: string }) {
  return (
    <Menu.FilterProvider defaultValue="ren" filter={props.external ? null : undefined}>
      <Menu.Root defaultOpen>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Input aria-label="Filter actions" />
              <Menu.List>
                <Menu.Item>{props.action ?? 'Rename'}</Menu.Item>
                <Menu.Item>Delete</Menu.Item>
              </Menu.List>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </Menu.FilterProvider>
  )
}

function Mixed(props: { filterChild: boolean }) {
  const child = (
    <Menu.SubmenuRoot
      onOpenChange={(open, details) => {
        if (!open) details.cancel()
      }}
    >
      <Menu.SubmenuTrigger>Move to</Menu.SubmenuTrigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>
            {props.filterChild && <Menu.Input aria-label="Folders" />}
            <Menu.List>
              <Menu.Item>Archive</Menu.Item>
            </Menu.List>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.SubmenuRoot>
  )
  const parent = (
    <Menu.Root defaultOpen>
      <Menu.Trigger>Actions</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>
            {!props.filterChild && <Menu.Input aria-label="Actions" />}
            <Menu.List>
              {props.filterChild ? <Menu.FilterProvider>{child}</Menu.FilterProvider> : child}
            </Menu.List>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
  return props.filterChild ? parent : <Menu.FilterProvider>{parent}</Menu.FilterProvider>
}

const deleteItem = () => screen.queryByRole('menuitem', { name: 'Delete' })

describe('Menu filtering', () => {
  const { render } = createRenderer()

  it.each([true, false])(
    'keeps focus in a submenu after a canceled close with child filtering %s',
    async (filterChild) => {
      const { user } = await render(<Mixed filterChild={filterChild} />)
      const trigger = screen.getByRole('menuitem', { name: 'Move to' })
      if (filterChild) await act(async () => trigger.focus())
      else {
        await waitFor(() => expect(screen.getByRole('searchbox')).toHaveFocus())
        await user.keyboard('{ArrowDown}')
      }
      await user.keyboard('{ArrowRight}')
      const child = filterChild
        ? screen.getByRole('searchbox', { name: 'Folders' })
        : screen.getByRole('menuitem', { name: 'Archive' })
      await waitFor(() => expect(child).toHaveFocus())
      await user.keyboard('{ArrowLeft}')
      expect(child).toHaveFocus()
    },
  )

  it('filters a renamed action against the current query', async () => {
    const { setProps } = await render(<Actions external={false} action="Rename" />)
    const input = screen.getByRole('searchbox')
    await waitFor(() => expect(input).toHaveFocus())
    expect(screen.getByRole('menuitem', { name: 'Rename' })).toBeVisible()
    await setProps({ action: 'Archive' })
    await waitFor(() => expect(screen.queryByRole('menuitem')).toBeNull())
    expect(input).toHaveValue('ren')
  })

  it('switches filtering off and on with an open query', async () => {
    const { setProps } = await render(<Actions external={false} />)
    const input = screen.getByRole('searchbox')
    await waitFor(() => expect(input).toHaveFocus())
    expect(deleteItem()).toBe(null)
    await setProps({ external: true })
    await waitFor(() => expect(deleteItem()).not.toBe(null))
    await setProps({ external: false })
    await waitFor(() => expect(deleteItem()).toBe(null))
    expect(input).toHaveValue('ren')
    expect(input).toHaveFocus()
  })
})
