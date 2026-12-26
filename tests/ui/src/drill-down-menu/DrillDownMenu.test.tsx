import { composingKey } from '../neutral/composingKey'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Drawer } from '@base-ui/react/drawer'
import { DrillDownMenu } from '@base-ui/react/drill-down-menu'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import { frames, realWait, reasons, settle, tick, useWarningClock, values } from '../neutral/timing'
import type { LevelName } from './fixtures'
import {
  HEIGHT_VARIABLE,
  Menu,
  SLIDE,
  back,
  byTestId,
  focus,
  heightVariable,
  level,
  link,
  list,
  live,
  mockLayout,
  positions,
  press,
  resizeLevel,
  root,
  title,
  trigger,
  useLayout,
  viewport,
} from './fixtures'

/**
 * The behavior tests of DrillDownMenu. Upstream has no drill-down, so this file is the spec: it is
 * written once in the neutral form and runs on every adapter and on the React mirror.
 *
 * jsdom has no layout and does not implement `inert`, so what a position, a scroll or `inert`
 * itself decides runs in the browsers only.
 */

const focused = (element: () => HTMLElement) =>
  waitFor(() => {
    expect(element()).toHaveFocus()
  })

const AT_ROOT = { root: 'active', men: 'ahead', shoes: 'ahead', sale: 'ahead' }
const AT_MEN = { root: 'behind', men: 'active', shoes: 'ahead', sale: 'ahead' }
const AT_SHOES = { root: 'behind', men: 'behind', shoes: 'active', sale: 'ahead' }

describe('<DrillDownMenu />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders a nav, divs, a ul, li, a, buttons and an h2, each with its data-slot', async () => {
      await render(<Menu />)

      const parts: [HTMLElement, string, string][] = [
        [root(), 'NAV', 'drill-down-menu'],
        [viewport(), 'DIV', 'drill-down-menu-viewport'],
        [level('men'), 'DIV', 'drill-down-menu-level'],
        [back('men'), 'BUTTON', 'drill-down-menu-level-back'],
        [title('men'), 'H2', 'drill-down-menu-level-title'],
        [list('men'), 'UL', 'drill-down-menu-level-list'],
        [byTestId('item-all-men'), 'LI', 'drill-down-menu-level-item'],
        [link('all-men'), 'A', 'drill-down-menu-level-link'],
        [trigger('shoes'), 'BUTTON', 'drill-down-menu-level-trigger'],
      ]
      for (const [element, tag, slot] of parts) {
        expect(element.tagName).toBe(tag)
        expect(element).toHaveAttribute('data-slot', slot)
      }
      expect(back('men')).toHaveAttribute('type', 'button')
      expect(trigger('men')).toHaveAttribute('type', 'button')
    })

    it('is a navigation landmark named by the app, with no menu or tree role', async () => {
      await render(<Menu />)

      expect(screen.getByRole('navigation', { name: 'All departments' })).toBe(root())
      for (const element of Array.from(root().querySelectorAll('[role]'))) {
        expect(element.getAttribute('role')).not.toMatch(/^(menu|menubar|menuitem|tree|treeitem)$/)
      }
    })

    it('gives the Title a tabindex of -1 and names the List by it', async () => {
      await render(<Menu />)

      expect(title('men')).toHaveAttribute('tabindex', '-1')
      await waitFor(() => {
        expect(list('men')).toHaveAttribute('aria-labelledby', title('men').id)
      })
      expect(title('men').id).not.toBe('')
      expect(list('root')).not.toHaveAttribute('aria-labelledby')
    })

    it('renders a Trigger as a disclosure that controls its Level', async () => {
      await render(<Menu />)

      await waitFor(() => {
        expect(trigger('men')).toHaveAttribute('aria-controls', level('men').id)
      })
      expect(level('men').id).not.toBe('')
      expect(trigger('men')).toHaveAttribute('aria-expanded', 'false')
      expect(trigger('men')).not.toHaveAttribute('data-open')
    })

    it('marks every Trigger of an open Level', async () => {
      await render(<Menu rootProps={{ defaultPath: ['men'] }} />)

      for (const name of ['men', 'men-again']) {
        expect(trigger(name)).toHaveAttribute('aria-expanded', 'true')
        expect(trigger(name)).toHaveAttribute('data-open')
      }
      expect(trigger('sale')).toHaveAttribute('aria-expanded', 'false')
      expect(trigger('sale')).not.toHaveAttribute('data-open')
    })

    it('marks the active Link as the current page, and only it', async () => {
      const { setProps } = await render(<Menu linkProps={{ active: true }} />)

      expect(link('women')).toHaveAttribute('aria-current', 'page')
      expect(link('women')).toHaveAttribute('data-active')
      expect(link('kids')).not.toHaveAttribute('aria-current')
      expect(link('kids')).not.toHaveAttribute('data-active')

      await setProps({ linkProps: { active: false } })

      expect(link('women')).not.toHaveAttribute('aria-current')
      expect(link('women')).not.toHaveAttribute('data-active')
    })

    it('hands each part its public state', async () => {
      await render(
        <Menu
          rootProps={{
            defaultPath: ['men'],
            className: (state: any) => `depth-${state.depth} ${state.activationDirection}`,
          }}
          levelProps={{ men: { className: (state: any) => `at-${state.position}` } }}
          triggerProps={{ className: (state: any) => `open-${state.open}` }}
          linkProps={{ active: true, className: (state: any) => `active-${state.active}` }}
        />,
      )

      expect(root()).toHaveClass('depth-1', 'none')
      expect(level('men')).toHaveClass('at-active')
      expect(trigger('men')).toHaveClass('open-true')
      expect(link('women')).toHaveClass('active-true')
    })
  })

  describe('prop: labels', () => {
    it('names a Back with no text "Back", and leaves one with a text alone', async () => {
      await render(<Menu backText={null} />)

      await waitFor(() => {
        expect(back('men')).toHaveAttribute('aria-label', 'Back')
      })
      expect(back('sale')).not.toHaveAttribute('aria-label')
    })

    it('names a Back with no text by labels.back', async () => {
      await render(<Menu backText={null} rootProps={{ labels: { back: 'Previous' } }} />)

      await waitFor(() => {
        expect(back('men')).toHaveAttribute('aria-label', 'Previous')
      })
    })

    it('keeps the aria-label the app gives a Back', async () => {
      await render(<Menu backText={null} backProps={{ 'aria-label': 'Up' }} />)
      await settle()

      expect(back('men')).toHaveAttribute('aria-label', 'Up')
    })

    it('drops the label once the Back gets a text', async () => {
      const { setProps } = await render(<Menu backText={null} />)
      await waitFor(() => {
        expect(back('men')).toHaveAttribute('aria-label', 'Back')
      })

      await setProps({ backText: 'Departments' })

      await waitFor(() => {
        expect(back('men')).not.toHaveAttribute('aria-label')
      })
    })
  })

  describe('prop: defaultPath', () => {
    it.each([
      { name: 'the root', path: [], expected: AT_ROOT, shown: 'root' },
      { name: 'one deep', path: ['men'], expected: AT_MEN, shown: 'men' },
      { name: 'two deep', path: ['men', 'shoes'], expected: AT_SHOES, shown: 'shoes' },
    ])('places every Level for $name and leaves only the last one live', async (row) => {
      await render(<Menu rootProps={{ defaultPath: row.path }} />)

      expect(positions()).toEqual(row.expected)
      expect(live()).toEqual([row.shown])
      expect(root()).toHaveAttribute('data-depth', String(row.path.length))
      expect(root()).toHaveAttribute('data-activation-direction', 'none')
    })

    it('moves no focus on mount', async () => {
      await render(<Menu rootProps={{ defaultPath: ['men', 'shoes'] }} />)
      await settle()
      await realWait(20)

      expect(document.body).toHaveFocus()
    })
  })

  describe('prop: path', () => {
    it('shows the Levels of the path the app gives, with the direction of each change', async () => {
      const { setProps } = await render(<Menu rootProps={{ path: [] }} />)

      await setProps({ rootProps: { path: ['men', 'shoes'] } })
      expect(positions()).toEqual(AT_SHOES)
      expect(live()).toEqual(['shoes'])
      expect(root()).toHaveAttribute('data-activation-direction', 'forward')

      await setProps({ rootProps: { path: ['men'] } })
      expect(positions()).toEqual(AT_MEN)
      expect(root()).toHaveAttribute('data-activation-direction', 'backward')

      await setProps({ rootProps: { path: ['sale'] } })
      expect(live()).toEqual(['sale'])
      expect(root()).toHaveAttribute('data-activation-direction', 'forward')
    })

    it('stays where the app holds it when a Trigger is pressed', async () => {
      const onPathChange = vi.fn()
      const { user } = await render(<Menu rootProps={{ path: [], onPathChange }} />)

      await user.click(trigger('men'))
      await settle()

      expect(values(onPathChange)).toEqual([['men']])
      expect(positions()).toEqual(AT_ROOT)
      expect(trigger('men')).toHaveFocus()
    })

    it('focuses the Title, then the opening Trigger, once the app gives the path a press asked for', async () => {
      const onPathChange = vi.fn()
      const { user, setProps } = await render(<Menu rootProps={{ path: [], onPathChange }} />)

      await user.click(trigger('men-again'))
      await setProps({ rootProps: { path: ['men'], onPathChange } })
      await focused(() => title('men'))

      await user.click(back('men'))
      await setProps({ rootProps: { path: [], onPathChange } })
      await focused(() => trigger('men-again'))
    })

    it('moves focus to the new Title, not to a Trigger, when the app closes the Level that has it', async () => {
      const { setProps } = await render(<Menu rootProps={{ path: ['men', 'shoes'] }} />)
      await focus(link('all-shoes'))

      await setProps({ rootProps: { path: ['men'] } })

      await focused(() => title('men'))
    })

    it('leaves focus that is outside the menu where it is', async () => {
      const app = (path: string[]) => (
        <div>
          <button type="button" data-testid="outside">
            Outside
          </button>
          <Menu rootProps={{ path }} />
        </div>
      )
      const { rerender } = await render(app([]))
      await focus(byTestId('outside'))

      await rerender(app(['men']))
      await settle()
      await realWait(20)

      expect(live()).toEqual(['men'])
      expect(byTestId('outside')).toHaveFocus()
    })
  })

  describe('prop: onPathChange', () => {
    it('reports each way in and out with its path and reason', async () => {
      const onPathChange = vi.fn()
      const { user } = await render(<Menu rootProps={{ onPathChange }} />)

      await user.click(trigger('men'))
      await focused(() => title('men'))
      await user.click(back('men'))
      await focused(() => trigger('men'))
      await press(trigger('men'), 'ArrowRight')
      await focused(() => title('men'))
      await press(title('men'), 'ArrowLeft')
      await focused(() => trigger('men'))
      await user.click(trigger('men'))
      await focused(() => title('men'))
      await press(title('men'), 'Escape')
      await focused(() => trigger('men'))

      expect(values(onPathChange)).toEqual([['men'], [], ['men'], [], ['men'], []])
      expect(reasons(onPathChange)).toEqual([
        'trigger-press',
        'close-press',
        'keyboard',
        'keyboard',
        'trigger-press',
        'escape-key',
      ])
    })

    it('keeps the Level and the focus when the change is canceled', async () => {
      const onPathChange = vi.fn((_: string[], details: { cancel(): void }) => details.cancel())
      const { user } = await render(<Menu rootProps={{ onPathChange }} />)

      await user.click(trigger('men'))
      await settle()

      expect(onPathChange).toHaveBeenCalledTimes(1)
      expect(positions()).toEqual(AT_ROOT)
      expect(trigger('men')).toHaveFocus()
      expect(root()).toHaveAttribute('data-activation-direction', 'none')
    })
  })

  describe('focus', () => {
    it.each([
      { name: 'a click', key: null },
      { name: 'Enter', key: '{Enter}' },
      { name: 'Space', key: ' ' },
    ])('goes to the Title when $name opens a Level', async ({ key }) => {
      const { user } = await render(<Menu />)

      if (key === null) {
        await user.click(trigger('men'))
      } else {
        await focus(trigger('men'))
        await user.keyboard(key)
      }

      await focused(() => title('men'))
      expect(positions()).toEqual(AT_MEN)
    })

    it('goes back to the opening Trigger through two Levels', async () => {
      const { user } = await render(<Menu />)
      await user.click(trigger('men'))
      await focused(() => title('men'))
      await user.click(trigger('shoes'))
      await focused(() => title('shoes'))

      await user.click(back('shoes'))
      await focused(() => trigger('shoes'))

      await user.click(back('men'))
      await focused(() => trigger('men'))
      expect(positions()).toEqual(AT_ROOT)
    })

    it('returns to the Trigger that was pressed of two that open one Level', async () => {
      const { user } = await render(<Menu />)
      await user.click(trigger('men-again'))
      await focused(() => title('men'))

      await user.click(back('men'))

      await focused(() => trigger('men-again'))
    })

    it('goes to Back in a Level with no Title', async () => {
      const { user } = await render(<Menu men="no-title" />)

      await user.click(trigger('men'))

      await focused(() => back('men'))
    })

    it('goes to the first control in a Level with neither Title nor Back', async () => {
      await expect(async () => {
        const { user } = await render(<Menu men="bare" />)
        await user.click(trigger('men'))
        await focused(() => link('all-men'))
        await realWait(20)
      }).toWarnDev('has no Back')
    })

    it('goes to the Title when the opening Trigger is gone', async () => {
      const { user, setProps } = await render(<Menu />)
      await user.click(trigger('men'))
      await focused(() => title('men'))
      await user.click(trigger('shoes'))
      await focused(() => title('shoes'))

      await setProps({ shoesTrigger: false })
      await user.click(back('shoes'))

      await focused(() => title('men'))
    })

    it('waits for a Level whose content is rendered once it opens', async () => {
      const { user, setProps } = await render(<Menu men="empty" />)
      await user.click(trigger('men'))
      await settle()

      await setProps({ men: 'full' })

      await focused(() => title('men'))
    })

    it('waits on the Root for a Level with no Title and no Back, and goes to its first control', async () => {
      await expect(async () => {
        const { user, setProps } = await render(<Menu men="empty" />)
        await user.click(trigger('men'))
        await focused(root)

        await setProps({ men: 'bare' })

        await focused(() => link('all-men'))
        expect(root()).not.toHaveAttribute('tabindex')
        await realWait(20)
      }).toWarnDev('has no Back')
    })

    it('goes back with Escape from a Level with nothing in it', async () => {
      const { user } = await render(<Menu men="empty" />)
      await user.click(trigger('men'))
      await focused(root)

      await user.keyboard('{Escape}')

      await focused(() => trigger('men'))
      expect(positions()).toEqual(AT_ROOT)
    })

    it('stays in the menu when the Level that has it is removed, and goes to its Title once it is back', async () => {
      await expect(async () => {
        const { setProps } = await render(<Menu rootProps={{ defaultPath: ['men'] }} />)
        await focus(link('all-men'))

        await setProps({ men: 'gone' })
        await focused(root)
        await realWait(20)

        await setProps({ men: 'full' })
        await focused(() => title('men'))
      }).toWarnDev(['the path has "men"', 'a Trigger opens "men"'])
    })

    it('leaves focus the user moved before the app gave the path a press asked for', async () => {
      const app = (path: string[]) => (
        <div>
          <button type="button" data-testid="outside">
            Outside
          </button>
          <Menu rootProps={{ path }} />
        </div>
      )
      const { user, rerender } = await render(app([]))
      await user.click(trigger('men'))
      await settle()
      await focus(byTestId('outside'))

      await rerender(app(['men']))
      await settle()
      await realWait(20)

      expect(live()).toEqual(['men'])
      expect(byTestId('outside')).toHaveFocus()
    })

    it('leaves focus alone when the user moved it before that content came', async () => {
      const app = (men: 'empty' | 'full') => (
        <div>
          <button type="button" data-testid="outside">
            Outside
          </button>
          <Menu men={men} />
        </div>
      )
      const { user, rerender } = await render(app('empty'))
      await user.click(trigger('men'))
      await settle()
      await focus(byTestId('outside'))

      await rerender(app('full'))
      await settle()
      await realWait(20)

      expect(byTestId('outside')).toHaveFocus()
    })
  })

  describe('keyboard', () => {
    it('moves between the rows of the Level with the arrows, Home and End, without wrapping', async () => {
      await render(<Menu rootProps={{ defaultPath: ['men'] }} />)
      await focus(back('men'))

      expect(await press(back('men'), 'ArrowDown')).toBe(false)
      expect(link('all-men')).toHaveFocus()
      await press(link('all-men'), 'ArrowDown')
      expect(trigger('shoes')).toHaveFocus()
      await press(trigger('shoes'), 'ArrowDown')
      expect(trigger('shoes')).toHaveFocus()
      await press(trigger('shoes'), 'Home')
      expect(back('men')).toHaveFocus()
      await press(back('men'), 'ArrowUp')
      expect(back('men')).toHaveFocus()
      await press(back('men'), 'End')
      expect(trigger('shoes')).toHaveFocus()
      await press(trigger('shoes'), 'ArrowUp')
      expect(link('all-men')).toHaveFocus()
    })

    it('moves from the Title, where focus lands, to the rows around it', async () => {
      await render(<Menu rootProps={{ defaultPath: ['men'] }} />)

      await focus(title('men'))
      await press(title('men'), 'ArrowDown')
      expect(link('all-men')).toHaveFocus()

      await focus(title('men'))
      await press(title('men'), 'ArrowUp')
      expect(back('men')).toHaveFocus()
    })

    it('opens nothing with the arrow toward the end on a Link', async () => {
      const onPathChange = vi.fn()
      await render(<Menu rootProps={{ onPathChange }} />)
      await focus(link('women'))

      expect(await press(link('women'), 'ArrowRight')).toBe(true)

      expect(onPathChange).not.toHaveBeenCalled()
    })

    it('leaves Escape and the arrow toward the start alone at the root', async () => {
      const onPathChange = vi.fn()
      const onKeyDown = vi.fn()
      await render(
        <div onKeyDown={onKeyDown}>
          <Menu rootProps={{ onPathChange }} />
        </div>,
      )
      await focus(trigger('men'))

      expect(await press(trigger('men'), 'Escape')).toBe(true)
      expect(await press(trigger('men'), 'ArrowLeft')).toBe(true)

      expect(onKeyDown).toHaveBeenCalledTimes(2)
      expect(onPathChange).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'Escape', key: 'Escape' },
      { name: 'the arrow toward the start', key: 'ArrowLeft' },
      { name: 'an arrow that moves', key: 'ArrowDown' },
    ])('keeps $name from the components around it', async ({ key }) => {
      // On the window: React and the web components listen on an ancestor of the menu.
      const onKeyDown = vi.fn()
      await render(<Menu rootProps={{ defaultPath: ['men'] }} />)
      await focus(back('men'))
      window.addEventListener('keydown', onKeyDown)

      try {
        expect(await press(back('men'), key)).toBe(false)

        expect(onKeyDown).not.toHaveBeenCalled()
      } finally {
        window.removeEventListener('keydown', onKeyDown)
      }
    })

    it('swaps the arrows right to left', async () => {
      await render(<Menu rootProps={{ style: { direction: 'rtl' } }} />)
      await focus(trigger('men'))

      expect(await press(trigger('men'), 'ArrowRight')).toBe(true)
      expect(live()).toEqual(['root'])

      await press(trigger('men'), 'ArrowLeft')
      await focused(() => title('men'))

      await press(title('men'), 'ArrowRight')
      await focused(() => trigger('men'))
    })

    it('leaves the arrows to a text field in a Level, and goes back from it with Escape', async () => {
      await render(
        <Menu rootProps={{ defaultPath: ['men'] }}>
          <li>
            <input type="text" data-testid="search" aria-label="Search" />
          </li>
        </Menu>,
      )
      await focus(byTestId('search'))

      for (const key of ['ArrowLeft', 'ArrowDown', 'Home']) {
        expect(await press(byTestId('search'), key)).toBe(true)
      }
      expect(live()).toEqual(['men'])

      await press(byTestId('search'), 'Escape')
      await focused(() => trigger('men'))
    })

    it.each([
      { name: 'Alt', init: { altKey: true } },
      { name: 'Control', init: { ctrlKey: true } },
      { name: 'Meta', init: { metaKey: true } },
      { name: 'Shift', init: { shiftKey: true } },
      { name: 'an input method composing', init: { isComposing: true } },
    ])('ignores a key with $name', async ({ init }) => {
      const onPathChange = vi.fn()
      await render(<Menu rootProps={{ defaultPath: ['men'], onPathChange }} />)
      await focus(back('men'))

      expect(composingKey(back('men'), 'Escape')).toBe(true)
      for (const key of ['Escape', 'ArrowLeft', 'ArrowDown']) {
        expect(await press(back('men'), key, init)).toBe(true)
      }

      expect(back('men')).toHaveFocus()
      expect(onPathChange).not.toHaveBeenCalled()
    })

    it('ignores a key something inside it handled', async () => {
      const onPathChange = vi.fn()
      await render(<Menu rootProps={{ defaultPath: ['men'], onPathChange }} />)
      back('men').addEventListener('keydown', (event) => event.preventDefault())
      await focus(back('men'))

      await press(back('men'), 'Escape')

      expect(onPathChange).not.toHaveBeenCalled()
    })

    it('handles only Escape with navigationKeys off', async () => {
      const onPathChange = vi.fn()
      await render(
        <Menu rootProps={{ defaultPath: ['men'], navigationKeys: false, onPathChange }} />,
      )
      await focus(trigger('shoes'))

      for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'Home']) {
        expect(await press(trigger('shoes'), key)).toBe(true)
      }
      expect(trigger('shoes')).toHaveFocus()
      expect(onPathChange).not.toHaveBeenCalled()

      await press(trigger('shoes'), 'Escape')
      expect(values(onPathChange)).toEqual([[]])
    })

    it('opens a Trigger rendered as another element with nativeButton off', async () => {
      const { user } = await render(
        <Menu triggerProps={{ nativeButton: false, render: <div /> }} />,
      )
      expect(trigger('men').tagName).toBe('DIV')
      expect(trigger('men')).toHaveAttribute('role', 'button')

      await focus(trigger('men'))
      await user.keyboard('{Enter}')

      await focused(() => title('men'))
    })
  })

  describe('in a Drawer', () => {
    const inDrawer = (onOpenChange: (...args: any[]) => void) => (
      <Drawer.Root defaultOpen onOpenChange={onOpenChange}>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="popup">
              <Drawer.Close data-testid="close">Close</Drawer.Close>
              <Menu rootProps={{ defaultPath: ['men'] }} />
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    )

    it('goes back with Escape at depth and closes the Drawer with it only at the root', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(inDrawer(onOpenChange))
      await focus(link('all-men'))

      await user.keyboard('{Escape}')

      await focused(() => trigger('men'))
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.queryByTestId('popup')).not.toBe(null)

      await user.keyboard('{Escape}')

      await waitFor(() => {
        expect(screen.queryByTestId('popup')).toBe(null)
      })
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][0]).toBe(false)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('escape-key')
    })

    it.skipIf(isJSDOM)('keeps Tab out of the other Levels', async () => {
      // The browser's own Tab: it is what skips `inert`.
      const { userEvent } = await import('vitest/browser')
      await render(inDrawer(vi.fn()))
      await waitFor(() => {
        expect(byTestId('popup')).toContainElement(document.activeElement as HTMLElement)
      })

      const visited = new Set<Element>()
      for (let index = 0; index < 8; index += 1) {
        await act(() => userEvent.tab())
        await frames(1)
        visited.add(document.activeElement!)
      }

      expect([...visited]).toContain(link('all-men'))
      for (const element of visited) {
        const owner = element.closest('[data-slot="drill-down-menu-level"]')
        expect(owner === null || owner === level('men')).toBe(true)
        expect(byTestId('popup')).toContainElement(element as HTMLElement)
      }
    })
  })

  describe('height', () => {
    const sized = (heights: Partial<Record<LevelName, number>>) =>
      Object.fromEntries(
        Object.entries(heights).map(([name, height]) => [
          name,
          { style: { display: 'block', height: `${height}px` } },
        ]),
      )

    it('writes the active Level height on the Viewport, through a change of Level and of its content', async () => {
      mockLayout()
      const { user } = await render(<Menu levelProps={sized({ root: 120, men: 80 })} />)
      await waitFor(() => {
        expect(heightVariable()).toBe('120px')
      })

      await user.click(trigger('men'))
      await waitFor(() => {
        expect(heightVariable()).toBe('80px')
      })

      await resizeLevel('men', 150)
      await waitFor(() => {
        expect(heightVariable()).toBe('150px')
      })
    })

    it('writes nothing for a Level with no height', async () => {
      mockLayout()
      await render(<Menu levelProps={{ root: { style: { display: 'none' } } }} />)
      await settle()
      await frames(2)

      expect(viewport().getAttribute('style') ?? '').not.toContain(HEIGHT_VARIABLE)
    })
  })

  describe('prop: onPathChangeComplete', () => {
    it('is not called on mount, and is called once the Level has changed', async () => {
      const onPathChangeComplete = vi.fn()
      const { user } = await render(
        <Menu rootProps={{ defaultPath: ['men'], onPathChangeComplete }} />,
      )
      await settle()
      await frames(2)
      expect(onPathChangeComplete).not.toHaveBeenCalled()

      await user.click(back('men'))

      await waitFor(() => {
        expect(values(onPathChangeComplete)).toEqual([[]])
      })
    })
  })

  describe.skipIf(isJSDOM)('with the Levels slid by CSS', () => {
    useLayout()

    it('focuses the Title while its Level is still sliding in, and the Trigger on the way back', async () => {
      const { user } = await render(<Menu />)

      await user.click(trigger('men'))
      await focused(() => title('men'))
      expect(getComputedStyle(level('men')).visibility).toBe('visible')
      await realWait(SLIDE + 100)

      await user.click(back('men'))
      await focused(() => trigger('men'))
    })

    it('focuses the Title when the keyboard opens a Level', async () => {
      const { user } = await render(<Menu />)
      await focus(trigger('men'))

      await user.keyboard('{ArrowRight}')

      await focused(() => title('men'))
    })

    it('leaves the other Levels unfocusable', async () => {
      await render(<Menu rootProps={{ defaultPath: ['men'] }} />)

      await focus(trigger('sale'))

      expect(trigger('sale')).not.toHaveFocus()
    })

    it('never scrolls the Viewport sideways', async () => {
      const { user } = await render(<Menu />)

      await user.click(trigger('men'))
      await focused(() => title('men'))
      await realWait(SLIDE + 100)

      expect(viewport().scrollLeft).toBe(0)
      expect(Math.round(level('men').getBoundingClientRect().left)).toBe(
        Math.round(viewport().getBoundingClientRect().left),
      )
    })

    it('skips a Title and an opening Trigger that are not displayed', async () => {
      const hidden = { style: { display: 'none' } }
      const { user, setProps } = await render(<Menu titleProps={hidden} />)
      await user.click(trigger('men'))
      await focused(() => back('men'))

      await setProps({ titleProps: hidden, triggerProps: hidden })
      await user.click(back('men'))

      await focused(() => trigger('men-again'))
    })

    it('scrolls what it focuses into view in a scroller around the menu, and nothing sideways', async () => {
      const rows = Array.from({ length: 8 }, (_, index) => (
        <li key={index} data-slot="drill-down-menu-level-item">
          Row {index}
        </li>
      ))
      const tall = { style: { maxHeight: 'none' } }
      const disabled = globalThis.BASE_UI_ANIMATIONS_DISABLED
      globalThis.BASE_UI_ANIMATIONS_DISABLED = false
      try {
        await render(
          <div data-testid="scroller" style={{ width: '300px', height: '100px', overflow: 'auto' }}>
            <Menu levelProps={{ root: tall, men: tall, shoes: tall }}>{rows}</Menu>
          </div>,
        )
        const scroller = byTestId('scroller')
        viewport().style.overflow = 'hidden'
        const isInView = (element: HTMLElement) => {
          const [own, around] = [element, scroller].map((each) => each.getBoundingClientRect())
          return own.top >= around.top - 1 && own.bottom <= around.bottom + 1
        }
        await waitFor(() => {
          expect(heightVariable()).toBe(`${level('root').offsetHeight}px`)
        })
        viewport().style.transition = `height ${SLIDE}ms`
        await focus(trigger('men-again'))
        scroller.scrollTop = 80
        expect(scroller.scrollTop).toBe(80)

        await press(trigger('men-again'), 'ArrowRight')
        await focused(() => title('men'))
        expect(isInView(title('men'))).toBe(true)
        expect([viewport().scrollLeft, scroller.scrollLeft]).toEqual([0, 0])
        await realWait(SLIDE + 100)

        // The short Level leaves the Viewport too low for the Trigger until it has grown.
        await focus(trigger('shoes'))
        await press(trigger('shoes'), 'ArrowRight')
        await focused(() => title('shoes'))
        await realWait(SLIDE + 100)
        await press(title('shoes'), 'Escape')
        await focused(() => trigger('shoes'))
        await waitFor(() => {
          expect(isInView(trigger('shoes'))).toBe(true)
        })
        await press(trigger('shoes'), 'Escape')
        await focused(() => trigger('men-again'))
        await waitFor(() => {
          expect(isInView(trigger('men-again'))).toBe(true)
        })
        expect([viewport().scrollLeft, scroller.scrollLeft]).toEqual([0, 0])
      } finally {
        globalThis.BASE_UI_ANIMATIONS_DISABLED = disabled
      }
    })

    it('calls onPathChangeComplete only after the slide', async () => {
      const onPathChangeComplete = vi.fn()
      const disabled = globalThis.BASE_UI_ANIMATIONS_DISABLED
      globalThis.BASE_UI_ANIMATIONS_DISABLED = false
      try {
        const { user } = await render(<Menu rootProps={{ onPathChangeComplete }} />)

        await user.click(trigger('men'))
        await focused(() => title('men'))
        expect(onPathChangeComplete).not.toHaveBeenCalled()

        await waitFor(() => {
          expect(values(onPathChangeComplete)).toEqual([['men']])
        })
      } finally {
        globalThis.BASE_UI_ANIMATIONS_DISABLED = disabled
      }
    })

    it('gives the Viewport the height of the active Level', async () => {
      const { user } = await render(
        <Menu levelProps={{ men: { style: { display: 'block', height: '120px' } } }} />,
      )
      await waitFor(() => {
        expect(heightVariable()).toBe(`${level('root').offsetHeight}px`)
      })
      const rootHeight = level('root').offsetHeight

      await user.click(trigger('men'))

      await waitFor(() => {
        expect(heightVariable()).toBe(`${level('men').offsetHeight}px`)
      })
      expect(level('men').offsetHeight).not.toBe(rootHeight)
    })

    it('starts a Level at the top each time it opens, and keeps the scroll of one that stays open', async () => {
      const rows = Array.from({ length: 8 }, (_, index) => (
        <li key={index} data-slot="drill-down-menu-level-item">
          Row {index}
        </li>
      ))
      const { user } = await render(<Menu>{rows}</Menu>)
      await user.click(trigger('men'))
      await focused(() => title('men'))
      // Little enough that the Trigger stays in view: a press on one out of view scrolls by itself.
      level('men').scrollTop = 20
      expect(level('men').scrollTop).toBe(20)

      await user.click(trigger('shoes'))
      await focused(() => title('shoes'))
      await realWait(SLIDE + 100)
      await user.click(back('shoes'))
      await focused(() => trigger('shoes'))
      expect(level('men').scrollTop).toBe(20)

      level('men').scrollTop = 100
      // By key: a press on Back would scroll to it first.
      await press(trigger('shoes'), 'Escape')
      await focused(() => trigger('men'))
      await realWait(SLIDE + 100)
      await user.click(trigger('men'))
      await focused(() => title('men'))
      expect(level('men').scrollTop).toBe(0)
    })
  })

  describe('server rendering', () => {
    it('renders every Level and link, with the positions and inert of a deep path', async () => {
      const { container } = await renderToString(
        <Menu rootProps={{ defaultPath: ['men', 'shoes'] }} linkProps={{ active: true }} />,
      )

      expect(positions(container)).toEqual(AT_SHOES)
      expect(live(container)).toEqual(['shoes'])
      expect(container.querySelectorAll('a[href]')).toHaveLength(5)
      expect(container.querySelectorAll('a[aria-current="page"]')).toHaveLength(1)
      expect(container.querySelector('[data-testid="trigger-men"]')).toHaveAttribute(
        'aria-expanded',
        'true',
      )
      expect(container.querySelector('nav')).toHaveAttribute('data-depth', '2')
      expect(container.innerHTML).not.toContain(HEIGHT_VARIABLE)
    })

    it('hydrates with no warning, no focus change and the same positions', async () => {
      const { container, hydrate } = await renderToString(
        <Menu rootProps={{ defaultPath: ['men', 'shoes'] }} />,
      )

      await expect(async () => {
        await expect(async () => {
          await hydrate()
          await settle()
          await realWait(20)
        }).not.toErrorDev()
      }).not.toWarnDev()

      expect(positions(container)).toEqual(AT_SHOES)
      expect(live(container)).toEqual(['shoes'])
      expect(document.body).toHaveFocus()
    })
  })

  describe('development warnings', () => {
    useWarningClock()

    const bare = (levels: React.ReactNode, rootProps: Record<string, any> = {}) => (
      <DrillDownMenu.Root aria-label="Departments" {...rootProps}>
        <DrillDownMenu.Viewport>{levels}</DrillDownMenu.Viewport>
      </DrillDownMenu.Root>
    )
    const child = (value: string, children?: React.ReactNode) => (
      <DrillDownMenu.Level value={value}>
        <DrillDownMenu.Back>Departments</DrillDownMenu.Back>
        {children}
      </DrillDownMenu.Level>
    )

    it('does not warn for a complete menu', async () => {
      await expect(async () => {
        await render(<Menu />)
        await tick(1)
      }).not.toWarnDev()
    })

    it.each([
      {
        name: 'two root Levels',
        message: 'several levels are the root',
        levels: (
          <React.Fragment>
            <DrillDownMenu.Level />
            <DrillDownMenu.Level />
          </React.Fragment>
        ),
      },
      {
        name: 'two Levels with one value',
        message: 'more than one Level has the value "a"',
        levels: (
          <React.Fragment>
            {child('a')}
            {child('a')}
          </React.Fragment>
        ),
      },
      {
        name: 'a Level inside a Level',
        message: 'a Level is rendered inside another Level',
        levels: child('a', child('b')),
      },
      {
        name: 'a Trigger with no Level',
        message: 'a Trigger opens "nowhere"',
        levels: (
          <DrillDownMenu.Level>
            <DrillDownMenu.Trigger value="nowhere">Nowhere</DrillDownMenu.Trigger>
          </DrillDownMenu.Level>
        ),
      },
      {
        name: 'a Level with content and no Back',
        message: 'the Level "a" has no Back',
        levels: (
          <DrillDownMenu.Level value="a">
            <DrillDownMenu.Title>A</DrillDownMenu.Title>
          </DrillDownMenu.Level>
        ),
      },
    ])('warns for $name', async ({ levels, message }) => {
      await expect(async () => {
        await render(bare(levels))
        await tick(1)
      }).toWarnDev(message)
    })

    it('warns for a path value with no Level', async () => {
      await expect(async () => {
        await render(bare(child('a'), { defaultPath: ['gone'] }))
        await tick(1)
      }).toWarnDev('the path has "gone"')
    })
  })
})
