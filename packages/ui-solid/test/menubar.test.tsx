import { Errored, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { Menu } from '../src/menu'
import { Menubar, useMenubarContext } from '../src/menubar'

/** Polls until `condition` holds. */
async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    flush()
  }
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

function TestMenubar(props: { menubarProps?: Record<string, any> }) {
  return (
    <Menubar data-testid="menubar" {...props.menubarProps}>
      <Menu.Root>
        <Menu.Trigger data-testid="file-trigger">File</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="file-menu">
              <Menu.Item>New</Menu.Item>
              <Menu.Item>Open</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <Menu.Root>
        <Menu.Trigger data-testid="edit-trigger">Edit</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="edit-menu">
              <Menu.Item>Undo</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </Menubar>
  )
}

function Consumer() {
  useMenubarContext()
  return null
}

describe('Solid Menubar', () => {
  it('renders a menubar of menuitem triggers', () => {
    render(() => <TestMenubar />)
    const menubar = byId('menubar')!
    expect(menubar.getAttribute('role')).toBe('menubar')
    expect(menubar.getAttribute('aria-orientation')).toBe('horizontal')
    expect(byId('file-trigger')!.getAttribute('role')).toBe('menuitem')
    expect(byId('edit-trigger')!.getAttribute('role')).toBe('menuitem')
    // One roving tab stop.
    expect(byId('file-trigger')!.tabIndex).toBe(0)
    expect(byId('edit-trigger')!.tabIndex).toBe(-1)
  })

  it('toggles a menu on click and opens the next one on hover while one is open', async () => {
    render(() => <TestMenubar />)
    const user = userEvent.setup()
    const menubar = byId('menubar')!

    await user.click(byId('file-trigger')!)
    await until(() => byId('file-menu') != null)
    expect(byId('file-menu')).not.toBe(null)
    await until(() => menubar.hasAttribute('data-has-submenu-open'))
    expect(menubar.hasAttribute('data-has-submenu-open')).toBe(true)

    await user.hover(byId('edit-trigger')!)
    await until(() => byId('edit-menu') != null)
    expect(byId('edit-menu')).not.toBe(null)
    await until(() => byId('file-menu') == null)
    expect(byId('file-menu')).toBe(null)

    await user.click(byId('edit-trigger')!)
    await until(() => byId('edit-menu') == null)
    expect(byId('edit-menu')).toBe(null)
    await until(() => !menubar.hasAttribute('data-has-submenu-open'))
    expect(menubar.hasAttribute('data-has-submenu-open')).toBe(false)
  })

  it('does not open a menu on hover while none is open', async () => {
    render(() => <TestMenubar />)
    const user = userEvent.setup()
    await user.hover(byId('file-trigger')!)
    await new Promise((resolve) => setTimeout(resolve, 100))
    flush()
    expect(byId('file-menu')).toBe(null)
  })

  it('moves focus between the triggers with the arrow keys', async () => {
    render(() => <TestMenubar />)
    const user = userEvent.setup()
    byId('file-trigger')!.focus()
    await user.keyboard('{ArrowRight}')
    flush()
    expect(document.activeElement).toBe(byId('edit-trigger'))
    await user.keyboard('{ArrowRight}')
    flush()
    expect(document.activeElement).toBe(byId('file-trigger'))
  })

  it('throws upstream text from useMenubarContext outside a menubar', () => {
    const { container } = render(() => (
      <Errored fallback={(error) => String((error() as Error).message)}>
        <Consumer />
      </Errored>
    ))
    flush()
    expect(container.textContent).toBe(
      'Base UI: MenubarContext is missing. Menubar parts must be placed within <Menubar>.',
    )
  })

  it('returns undefined from an optional useMenubarContext outside a menubar', () => {
    render(() => <span data-testid="optional">{String(useMenubarContext(true))}</span>)
    expect(byId('optional')!.textContent).toBe('undefined')
  })
})
