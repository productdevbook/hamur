import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen, within } from '@mui/internal-test-utils'
import { createInstance } from '../../../../packages/ui-core/src/primitive/index'
import { createTestHost } from '../../../../packages/ui-core/test/primitive/host'
import { sidebarPrimitive } from '../../../../packages/ui-dom/src/sidebar'
import { firePageShow } from '../neutral/visibility'
import { settle } from '../neutral/timing'
import { Shell, byId, focus, reasons, stubDrawer } from './fixtures'

/**
 * Sidebar: the inline states (expanded, rail, hidden), the Trigger, the shortcut, the
 * ResizeHandle's keys, the sections (Group, MenuItem, Submenu and the rail's flyout), the Nav's
 * keys, the drawer under the drawer query, storage and the server render. The decision of
 * `docs/design/log/sidebar-research.md`.
 */
describe('Sidebar', () => {
  const { render, renderToString } = createRenderer()

  afterEach(() => {
    vi.unstubAllGlobals()
    document.cookie = 'sidebar-test=; max-age=0; path=/'
  })

  describe('structure and names', () => {
    it('renders a named nav of groups and lists, the active item the current page', async () => {
      await render(<Shell />)
      const nav = screen.getByRole('navigation', { name: 'Main' })
      expect(nav).toBe(byId('nav'))
      expect(screen.getByRole('group', { name: 'Platform' })).toBe(byId('group'))
      expect(within(nav).getAllByRole('list')[0]).toBe(byId('menu'))
      expect(byId('menu')).toHaveAttribute('data-level', '1')
      expect(byId('submenu-menu')).toHaveAttribute('data-level', '2')
      expect(within(byId('menu')).getAllByRole('listitem')[0]).toBe(byId('item-home'))
      expect(byId('home')).toHaveAttribute('aria-current', 'page')
      expect(byId('inbox')).not.toHaveAttribute('aria-current')
      expect(byId('item-home')).toHaveAttribute('data-active')
      expect(screen.getByRole('link', { name: 'Home' })).toBe(byId('home'))
      expect(byId('home').getAttribute('aria-describedby')).toBe(byId('badge').id)
    })

    it('names the Trigger, the Close and the ResizeHandle from the labels', async () => {
      await render(<Shell rootProps={{ labels: { trigger: 'Menu', close: 'Hide menu' } }} />)
      expect(byId('trigger')).toHaveAttribute('aria-label', 'Menu')
      expect(byId('close')).toHaveAttribute('aria-label', 'Hide menu')
      expect(byId('handle')).toHaveAttribute('aria-label', 'Sidebar')
      expect(byId('trigger')).toHaveAttribute('aria-controls', byId('panel').id)
      expect(byId('handle')).toHaveAttribute('aria-controls', byId('panel').id)
    })
  })

  describe('expanded, rail and hidden', () => {
    it('collapses to the rail and back from the Trigger', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Shell rootProps={{ onOpenChange }} />)
      expect(byId('root')).toHaveAttribute('data-open')
      expect(byId('trigger')).toHaveAttribute('aria-expanded', 'true')
      await user.click(byId('trigger'))
      expect(onOpenChange.mock.calls[0][0]).toBe(false)
      expect(reasons(onOpenChange)).toEqual(['trigger-press'])
      expect(byId('root')).toHaveAttribute('data-collapsed', 'rail')
      expect(byId('trigger')).toHaveAttribute('aria-expanded', 'false')
      expect(byId('panel')).not.toHaveAttribute('inert')
      await user.click(byId('trigger'))
      expect(byId('root')).toHaveAttribute('data-open')
      expect(byId('root')).not.toHaveAttribute('data-collapsed')
    })

    it('makes a hidden panel inert and moves the focus inside it to the Trigger', async () => {
      const { user } = await render(<Shell rootProps={{ collapsedTo: 'hidden' }} />)
      await focus(byId('inbox'))
      expect(document.activeElement).toBe(byId('inbox'))
      await user.click(byId('close'))
      expect(byId('panel')).toHaveAttribute('inert')
      expect(byId('root')).toHaveAttribute('data-collapsed', 'hidden')
      expect(document.activeElement).toBe(byId('trigger'))
      expect(byId('handle')).toHaveAttribute('hidden')
    })

    it('hides the item actions and group triggers in the rail and shows the group content', async () => {
      const { user } = await render(<Shell groupProps={{ defaultOpen: false }} />)
      expect(byId('group-trigger')).toHaveAttribute('aria-expanded', 'false')
      await user.click(byId('trigger'))
      expect(byId('group-trigger')).toHaveAttribute('hidden')
      expect(byId('home-action')).toHaveAttribute('hidden')
      expect(byId('group')).toHaveAttribute('data-open')
      expect(byId('group-content')).not.toHaveAttribute('hidden')
    })

    it('moves the focus of a part the rail hides to its item`s button', async () => {
      await render(<Shell />)
      await focus(byId('home-action'))
      await act(async () => {
        fireEvent.keyDown(byId('home-action'), { key: 'b', code: 'KeyB', ctrlKey: true })
      })
      expect(byId('root')).toHaveAttribute('data-collapsed', 'rail')
      expect(document.activeElement).toBe(byId('home'))
    })
  })

  describe('shortcut', () => {
    it('toggles on Control+B and names the shortcut on the Trigger', async () => {
      const onOpenChange = vi.fn()
      await render(<Shell rootProps={{ onOpenChange }} />)
      expect(byId('trigger')).toHaveAttribute('aria-keyshortcuts', 'Control+B')
      await act(async () => {
        fireEvent.keyDown(document.body, { key: 'b', code: 'KeyB', ctrlKey: true })
      })
      expect(reasons(onOpenChange)).toEqual(['keyboard'])
      expect(byId('root')).toHaveAttribute('data-collapsed', 'rail')
    })

    it('registers nothing with a null shortcut', async () => {
      const onOpenChange = vi.fn()
      await render(<Shell rootProps={{ onOpenChange, shortcut: null }} />)
      expect(byId('trigger')).not.toHaveAttribute('aria-keyshortcuts')
      await act(async () => {
        fireEvent.keyDown(document.body, { key: 'b', code: 'KeyB', ctrlKey: true })
      })
      expect(onOpenChange).not.toHaveBeenCalled()
    })
  })

  describe('resize handle', () => {
    it('is a separator valued in pixels that the arrows, Home and Enter move', async () => {
      const onWidthChange = vi.fn()
      const onWidthCommitted = vi.fn()
      const { user } = await render(<Shell rootProps={{ onWidthChange, onWidthCommitted }} />)
      const handle = byId('handle')
      expect(handle).toHaveAttribute('role', 'separator')
      expect(handle).toHaveAttribute('aria-orientation', 'vertical')
      expect(handle).toHaveAttribute('aria-valuenow', '256')
      expect(handle).toHaveAttribute('aria-valuemin', '192')
      expect(handle).toHaveAttribute('aria-valuetext', '256 pixels')
      expect(byId('root').style.getPropertyValue('--sidebar-width')).toBe('256px')
      await focus(handle)
      await user.keyboard('{ArrowRight}')
      expect(onWidthChange.mock.calls[0][0]).toBe(264)
      expect(reasons(onWidthChange)).toEqual(['keyboard'])
      expect(onWidthCommitted.mock.calls[0][0]).toBe(264)
      expect(handle).toHaveAttribute('aria-valuenow', '264')
      expect(byId('root').style.getPropertyValue('--sidebar-width')).toBe('264px')
      await user.keyboard('{Home}')
      expect(handle).toHaveAttribute('aria-valuenow', '192')
      await user.keyboard('{Enter}')
      expect(byId('root')).toHaveAttribute('data-collapsed', 'rail')
      expect(handle).toHaveAttribute('aria-valuetext', 'Collapsed')
      await user.keyboard('{Enter}')
      expect(byId('root')).toHaveAttribute('data-open')
    })

    it('stores the committed width in a cookie with a storage key', async () => {
      const { user } = await render(<Shell rootProps={{ storageKey: 'sidebar-test' }} />)
      await focus(byId('handle'))
      await user.keyboard('{ArrowRight}')
      expect(decodeURIComponent(document.cookie)).toContain(
        'sidebar-test={"open":true,"collapsedTo":"rail","width":264}',
      )
    })

    it('reads the stored state when it mounts', async () => {
      document.cookie = `sidebar-test=${encodeURIComponent('{"open":false,"width":300}')}; path=/`
      await render(<Shell rootProps={{ storageKey: 'sidebar-test' }} />)
      expect(byId('root')).toHaveAttribute('data-collapsed', 'rail')
      expect(byId('root').style.getPropertyValue('--sidebar-width')).toBe('300px')
    })
  })

  describe('local storage', () => {
    afterEach(() => {
      window.localStorage.removeItem('sidebar-test')
    })

    it('applies the stored state once mounted', async () => {
      window.localStorage.setItem('sidebar-test', '{"open":false,"width":320}')
      await render(<Shell rootProps={{ storageKey: 'sidebar-test', storage: 'local' }} />)
      expect(byId('root')).toHaveAttribute('data-collapsed', 'rail')
      expect(byId('root').style.getPropertyValue('--sidebar-width')).toBe('320px')
    })

    it.each(['cookie', 'local'])('restores the latest %s preferences on Back', async (storage) => {
      const { user } = await render(<Shell rootProps={{ storageKey: 'sidebar-test', storage }} />)
      const saved = '{"open":false,"collapsedTo":"hidden","width":320}'
      if (storage === 'local') window.localStorage.setItem('sidebar-test', saved)
      else document.cookie = `sidebar-test=${encodeURIComponent(saved)}; path=/`
      await firePageShow(false)
      expect(byId('root')).toHaveAttribute('data-open')
      await firePageShow()
      await settle()
      expect(byId('root')).toHaveAttribute('data-collapsed', 'hidden')
      expect(byId('root').style.getPropertyValue('--sidebar-width')).toBe('320px')
      await user.click(byId('trigger'))
      expect(byId('root')).toHaveAttribute('data-open')
      expect(byId('root').style.getPropertyValue('--sidebar-width')).toBe('320px')
    })

    it('leaves controlled preferences alone on Back', async () => {
      const instance = createInstance(sidebarPrimitive, {
        host: createTestHost().host(),
        options: { storageKey: 'sidebar-test', storage: 'local', width: 300 },
      })
      const detach = instance.api.attachRoot(document.createElement('div'))
      try {
        window.localStorage.setItem('sidebar-test', '{"open":false,"width":320}')
        await firePageShow()
        await settle()
        expect(instance.state.open).toBe(true)
        expect(instance.state.width).toBe(300)
      } finally {
        detach()
        instance.destroy()
      }
    })

    it('stores the state on a change', async () => {
      const { user } = await render(
        <Shell rootProps={{ storageKey: 'sidebar-test', storage: 'local' }} />,
      )
      await user.click(byId('trigger'))
      expect(window.localStorage.getItem('sidebar-test')).toBe(
        '{"open":false,"collapsedTo":"rail","width":256}',
      )
    })

    it('renders the script that applies it before the first paint on the server only', async () => {
      const { container } = await renderToString(
        <Shell rootProps={{ storageKey: 'sidebar-test', storage: 'local' }} />,
      )
      const root = container.querySelector('[data-slot="sidebar"]')!
      expect(root.lastElementChild!.tagName).toBe('SCRIPT')
      expect(root.lastElementChild!.textContent).toContain('"sidebar-test"')
      const { container: cookie } = await renderToString(
        <Shell rootProps={{ storageKey: 'sidebar-test' }} />,
      )
      expect(cookie.querySelector('[data-slot="sidebar"] > script')).toBe(null)
      const { container: client } = await render(
        <Shell rootProps={{ storageKey: 'sidebar-test', storage: 'local' }} />,
      )
      expect(client.querySelector('[data-slot="sidebar"] > script')).toBe(null)
    })
  })

  describe('stored collapsedTo and controlled values', () => {
    afterEach(() => {
      window.localStorage.removeItem('sidebar-test')
    })

    it('brings `collapsedTo` back from local storage over the prop`s first value', async () => {
      const first = await render(
        <Shell
          rootProps={{ storageKey: 'sidebar-test', storage: 'local', collapsedTo: 'hidden' }}
        />,
      )
      await first.user.click(byId('trigger'))
      expect(window.localStorage.getItem('sidebar-test')).toBe(
        '{"open":false,"collapsedTo":"hidden","width":256}',
      )
      first.unmount()
      await render(<Shell rootProps={{ storageKey: 'sidebar-test', storage: 'local' }} />)
      expect(byId('root')).toHaveAttribute('data-collapsed', 'hidden')
      expect(byId('panel')).toHaveAttribute('inert')
    })

    it('ignores a malformed stored `collapsedTo`', async () => {
      window.localStorage.setItem('sidebar-test', '{"open":false,"collapsedTo":"none"}')
      await render(
        <Shell
          rootProps={{ storageKey: 'sidebar-test', storage: 'local', collapsedTo: 'hidden' }}
        />,
      )
      expect(byId('root')).toHaveAttribute('data-collapsed', 'hidden')
    })

    it.each([
      { name: 'open', props: { open: true, onOpenChange: () => {} } },
      { name: 'width', props: { width: 300, onWidthChange: () => {} } },
    ])('stores nothing while $name is controlled', async ({ props }) => {
      const { user } = await render(
        <Shell rootProps={{ storageKey: 'sidebar-test', storage: 'local', ...props }} />,
      )
      await focus(byId('handle'))
      await user.keyboard('{ArrowRight}')
      await user.click(byId('trigger'))
      expect(window.localStorage.getItem('sidebar-test')).toBe(null)
    })

    it.skipIf(isJSDOM)(
      'applies the stored state before hydration, and hydration keeps it',
      async () => {
        window.localStorage.setItem(
          'sidebar-test',
          '{"open":false,"collapsedTo":"hidden","width":320}',
        )
        const { container, hydrate } = await renderToString(
          <Shell rootProps={{ storageKey: 'sidebar-test', storage: 'local' }} />,
        )
        const root = container.querySelector('[data-slot="sidebar"]') as HTMLElement
        const panel = container.querySelector('[data-slot="sidebar-panel"]') as HTMLElement
        expect(root).toHaveAttribute('data-open')
        const script = root.lastElementChild as HTMLScriptElement
        Object.defineProperty(document, 'currentScript', { value: script, configurable: true })
        try {
          // eslint-disable-next-line no-new-func
          new Function(script.textContent!)()
        } finally {
          delete (document as any).currentScript
        }
        expect(root).toHaveAttribute('data-collapsed', 'hidden')
        expect(root).not.toHaveAttribute('data-open')
        expect(panel).toHaveAttribute('inert')
        expect(root.style.getPropertyValue('--sidebar-width')).toBe('320px')
        // What each frame paints while the page hydrates: sampled before the frame is drawn.
        const frames: string[] = []
        let sampling = true
        const live = () => ({
          root: container.querySelector('[data-slot="sidebar"]') as HTMLElement,
          panel: container.querySelector('[data-slot="sidebar-panel"]') as HTMLElement,
        })
        const sample = () => {
          if (!sampling) return
          const now = live()
          frames.push(
            `${now.root.getAttribute('data-collapsed')} ${now.root.hasAttribute('data-open')} ${now.panel.hasAttribute('inert')}`,
          )
          requestAnimationFrame(sample)
        }
        requestAnimationFrame(sample)
        await hydrate()
        await settle()
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        sampling = false
        expect(frames.length).toBeGreaterThan(0)
        expect(new Set(frames)).toEqual(new Set(['hidden false true']))
        const hydrated = live()
        expect(hydrated.root).toHaveAttribute('data-collapsed', 'hidden')
        expect(hydrated.root).not.toHaveAttribute('data-open')
        expect(hydrated.panel).toHaveAttribute('inert')
        expect(hydrated.root.style.getPropertyValue('--sidebar-width')).toBe('320px')
      },
    )
  })

  describe('sections', () => {
    it('shows and hides a group`s content from its GroupTrigger', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Shell groupProps={{ onOpenChange }} />)
      expect(byId('group-trigger')).toHaveAttribute('aria-expanded', 'true')
      await user.click(byId('group-trigger'))
      expect(onOpenChange.mock.calls[0][0]).toBe(false)
      expect(byId('group-trigger')).toHaveAttribute('aria-expanded', 'false')
      expect(byId('group-content')).toHaveAttribute('hidden')
    })

    it('shows a submenu inline, and as a flyout in the rail that Escape closes', async () => {
      const { user } = await render(<Shell />)
      const settings = byId('settings')
      expect(settings).toHaveAttribute('aria-expanded', 'false')
      await user.click(settings)
      expect(settings).toHaveAttribute('aria-expanded', 'true')
      expect(settings).toHaveAttribute('aria-controls', byId('submenu').id)
      expect(byId('submenu')).not.toHaveAttribute('data-flyout')
      await user.click(settings)
      await user.click(byId('trigger'))
      await user.click(settings)
      expect(byId('submenu')).toHaveAttribute('data-flyout')
      expect(settings).toHaveAttribute('aria-expanded', 'true')
      await focus(byId('profile'))
      await user.keyboard('{Escape}')
      expect(settings).toHaveAttribute('aria-expanded', 'false')
      expect(document.activeElement).toBe(settings)
    })

    it('marks a closed item whose submenu holds the current page', async () => {
      const { user } = await render(<Shell profileActive />)
      expect(byId('item-settings')).toHaveAttribute('data-current-within')
      await user.click(byId('settings'))
      expect(byId('item-settings')).not.toHaveAttribute('data-current-within')
    })
  })

  describe('navigation keys', () => {
    it('moves between the visible items with the arrows, Home and End, without wrapping', async () => {
      const { user } = await render(<Shell />)
      await focus(byId('group-trigger'))
      await user.keyboard('{ArrowDown}')
      expect(document.activeElement).toBe(byId('home'))
      await user.keyboard('{ArrowDown}')
      expect(document.activeElement).toBe(byId('inbox'))
      await user.keyboard('{End}')
      expect(document.activeElement).toBe(byId('settings'))
      await user.keyboard('{ArrowDown}')
      expect(document.activeElement).toBe(byId('settings'))
      await user.keyboard('{Home}')
      expect(document.activeElement).toBe(byId('group-trigger'))
    })

    it('does nothing with navigationKeys off', async () => {
      const { user } = await render(<Shell rootProps={{ navigationKeys: false }} />)
      await focus(byId('home'))
      await user.keyboard('{ArrowDown}')
      expect(document.activeElement).toBe(byId('home'))
    })
  })

  describe('drawer', () => {
    it('is a modal dialog under the drawer query that Escape closes back to the Trigger', async () => {
      stubDrawer(true)
      const onDrawerOpenChange = vi.fn()
      const { user } = await render(
        <Shell rootProps={{ drawerQuery: '(max-width: 767px)', onDrawerOpenChange }} />,
      )
      expect(byId('root')).toHaveAttribute('data-drawer')
      expect(byId('trigger')).toHaveAttribute('aria-haspopup', 'dialog')
      expect(byId('trigger')).toHaveAttribute('aria-expanded', 'false')
      expect(byId('panel')).toHaveAttribute('hidden')
      expect(byId('handle')).toHaveAttribute('hidden')
      await user.click(byId('trigger'))
      expect(reasons(onDrawerOpenChange)).toEqual(['trigger-press'])
      const dialog = screen.getByRole('dialog', { name: 'Sidebar' })
      expect(dialog).toBe(byId('panel'))
      expect(dialog).toHaveAttribute('aria-modal', 'true')
      expect(byId('trigger')).toHaveAttribute('aria-expanded', 'true')
      await vi.waitFor(() =>
        expect(within(dialog).queryByRole('link', { name: 'Home' })).not.toBe(null),
      )
      await user.keyboard('{Escape}')
      expect(reasons(onDrawerOpenChange)).toEqual(['trigger-press', 'escape-key'])
      expect(byId('trigger')).toHaveAttribute('aria-expanded', 'false')
      await vi.waitFor(() => expect(document.activeElement).toBe(byId('trigger')))
    })

    it('closes on a link press and when the query stops matching', async () => {
      const setMatches = stubDrawer(true)
      const onDrawerOpenChange = vi.fn()
      const { user } = await render(
        <Shell rootProps={{ drawerQuery: '(max-width: 767px)', onDrawerOpenChange }} />,
      )
      await user.click(byId('trigger'))
      await user.click(byId('inbox'))
      expect(reasons(onDrawerOpenChange)).toEqual(['trigger-press', 'link-press'])
      await user.click(byId('trigger'))
      await setMatches(false)
      expect(reasons(onDrawerOpenChange)).toEqual([
        'trigger-press',
        'link-press',
        'trigger-press',
        'window-resize',
      ])
      expect(byId('root')).not.toHaveAttribute('data-drawer')
      expect(byId('panel')).not.toHaveAttribute('role')
      expect(byId('panel')).not.toHaveAttribute('hidden')
      expect(byId('panel')).not.toHaveAttribute('popover')
    })
  })

  describe('actions', () => {
    it('toggles and sets the width through actionsRef', async () => {
      const actionsRef = { current: null as any }
      await render(<Shell rootProps={{ actionsRef }} />)
      await act(async () => actionsRef.current.setWidth(320))
      expect(byId('handle')).toHaveAttribute('aria-valuenow', '320')
      await act(async () => actionsRef.current.toggle())
      expect(byId('root')).toHaveAttribute('data-collapsed', 'rail')
    })
  })

  describe('server rendering', () => {
    it('renders the wide layout with the width and no dialog', async () => {
      const { container } = await renderToString(<Shell />)
      const root = container.querySelector('[data-slot="sidebar"]') as HTMLElement
      expect(root.style.getPropertyValue('--sidebar-width')).toBe('256px')
      expect(root).not.toHaveAttribute('data-drawer')
      expect(container.querySelector('[role="dialog"]')).toBe(null)
      expect(container.querySelector('[aria-current="page"]')).not.toBe(null)
    })
  })
})
