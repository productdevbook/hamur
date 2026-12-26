import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { fireEvent, screen } from '@mui/internal-test-utils'
import { settle, tick, useWarningClock } from '../neutral/timing'
import {
  Bar,
  Extra,
  Fields,
  HEIGHT,
  SCROLL,
  Trigger,
  ariaAttributes,
  badge,
  blur,
  byTestId,
  createScroller,
  focus,
  heightVariable,
  icon,
  item,
  label,
  link,
  list,
  mockLayout,
  mockViewport,
  press,
  resizeRoot,
  root,
} from './fixtures'

/**
 * The behavior tests of BottomNavigation. Upstream has no bottom bar, so this file is the spec:
 * it is written once in the neutral form and runs on every adapter and on the React mirror.
 *
 * jsdom has no layout, so the scroll position, the bar's height and the viewports are the
 * fixtures' (a scroller whose `scrollTop` the test sets, an `offsetHeight` read from the inline
 * height, a visual viewport the test resizes); Chromium measures the bar itself.
 */

const collapsed = () => root().hasAttribute('data-collapsed')
const keyboardOpen = () => root().hasAttribute('data-keyboard-open')

describe('<BottomNavigation />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders a nav, a ul, an li and an a', async () => {
      await render(<Bar />)

      expect(root().tagName).toBe('NAV')
      expect(list().tagName).toBe('UL')
      expect(item('home').tagName).toBe('LI')
      expect(link('home').tagName).toBe('A')
      expect(icon('home').tagName).toBe('SPAN')
      expect(label('home').tagName).toBe('SPAN')
      expect(badge().tagName).toBe('SPAN')
    })

    it('renders a navigation landmark named by the app, a list of three items and three links', async () => {
      await render(<Bar />)

      expect(screen.getByRole('navigation', { name: 'Main' })).toBe(root())
      expect(screen.getByRole('list')).toBeVisible()
      expect(screen.getAllByRole('listitem')).toHaveLength(3)
      expect(screen.getAllByRole('link')).toHaveLength(3)
    })

    it('gives the landmark no name of its own', async () => {
      await render(<Bar rootProps={{ 'aria-label': undefined }} />)

      expect(root()).not.toHaveAttribute('aria-label')
      expect(root()).not.toHaveAttribute('aria-labelledby')
    })

    it('names the landmark from the aria-labelledby the app gives', async () => {
      await render(
        <div>
          <h2 id="nav-title">Primary</h2>
          <Bar rootProps={{ 'aria-label': undefined, 'aria-labelledby': 'nav-title' }} />
        </div>,
      )

      expect(screen.getByRole('navigation', { name: 'Primary' })).toBe(root())
    })

    it('hides the Icon from assistive technology and gives the Label and the Badge no aria', async () => {
      await render(<Bar />)

      expect(icon('home')).toHaveAttribute('aria-hidden', 'true')
      expect(ariaAttributes(badge())).toEqual([])
      expect(ariaAttributes(label('home'))).toEqual([])
    })

    it('gives the List and the Items no aria attribute of their own', async () => {
      await render(<Bar />)

      expect(ariaAttributes(list())).toEqual([])
      expect(ariaAttributes(item('home'))).toEqual([])
    })

    it('keeps the props and the attributes when a part is rendered through render', async () => {
      await render(
        <Bar active="home" linkProps={{ render: <a data-routed="" />, className: 'routed' }} />,
      )

      expect(link('home')).toHaveAttribute('data-routed')
      expect(link('home')).toHaveAttribute('href', '#home')
      expect(link('home')).toHaveAttribute('aria-current', 'page')
      expect(link('home')).toHaveAttribute('data-active')
      expect(link('home')).toHaveClass('routed')
    })

    it('hands the Root its collapsed and keyboardOpen state and the Link its active state', async () => {
      const rootClass = vi.fn(
        (state: { collapsed: boolean; keyboardOpen: boolean }) =>
          `collapsed-${state.collapsed} keyboard-${state.keyboardOpen}`,
      )
      const linkClass = vi.fn((state: { active: boolean }) => `active-${state.active}`)
      await render(
        <Bar
          active="inbox"
          rootProps={{ className: rootClass }}
          linkProps={{ className: linkClass }}
        />,
      )

      expect(root()).toHaveClass('collapsed-false', 'keyboard-false')
      expect(link('inbox')).toHaveClass('active-true')
      expect(link('home')).toHaveClass('active-false')
    })
  })

  describe('prop: active', () => {
    it('marks the active Link as the current page and its Item, Icon, Label and Badge as active', async () => {
      await render(<Bar active="inbox" />)

      expect(link('inbox')).toHaveAttribute('aria-current', 'page')
      for (const part of [link('inbox'), item('inbox'), icon('inbox'), label('inbox'), badge()]) {
        expect(part).toHaveAttribute('data-active')
      }
    })

    it('leaves every other destination with no aria-current and no data-active', async () => {
      await render(<Bar active="inbox" />)

      for (const name of ['home', 'profile'] as const) {
        expect(link(name)).not.toHaveAttribute('aria-current')
        for (const part of [link(name), item(name), icon(name), label(name)]) {
          expect(part).not.toHaveAttribute('data-active')
        }
      }
    })

    it('marks no Link as the current page when none is active', async () => {
      await render(<Bar />)

      for (const name of ['home', 'inbox', 'profile'] as const) {
        expect(link(name)).not.toHaveAttribute('aria-current')
        expect(item(name)).not.toHaveAttribute('data-active')
      }
      expect(badge()).not.toHaveAttribute('data-active')
    })

    it('moves the current page when active changes', async () => {
      const { setProps } = await render(<Bar active="home" />)
      expect(link('home')).toHaveAttribute('aria-current', 'page')

      await setProps({ active: 'profile' })

      expect(link('home')).not.toHaveAttribute('aria-current')
      expect(item('home')).not.toHaveAttribute('data-active')
      expect(link('profile')).toHaveAttribute('aria-current', 'page')
      expect(item('profile')).toHaveAttribute('data-active')
      expect(icon('profile')).toHaveAttribute('data-active')
    })

    it('has no current page after active is removed', async () => {
      const { setProps } = await render(<Bar active="home" />)
      expect(link('home')).toHaveAttribute('aria-current', 'page')

      await setProps({ active: null })

      expect(link('home')).not.toHaveAttribute('aria-current')
      expect(item('home')).not.toHaveAttribute('data-active')
      expect(label('home')).not.toHaveAttribute('data-active')
    })
  })

  describe('names and descriptions', () => {
    it('names a Link from its Label with aria-labelledby', async () => {
      await render(<Bar />)

      for (const name of ['home', 'inbox', 'profile'] as const) {
        expect(link(name)).toHaveAttribute('aria-labelledby', label(name).id)
        expect(label(name).id).not.toBe('')
      }
      expect(screen.getByRole('link', { name: 'Home' })).toBe(link('home'))
      expect(screen.getByRole('link', { name: 'Profile' })).toBe(link('profile'))
    })

    it('keeps the name when the Label is hidden by display: none', async () => {
      await render(<Bar />)
      for (const name of ['home', 'inbox', 'profile'] as const) {
        label(name).style.display = 'none'
      }

      expect(label('home')).not.toBeVisible()
      expect(screen.getByRole('link', { name: 'Home' })).toBe(link('home'))
    })

    it('names an icon-only Link from its own aria-label and sets no aria-labelledby', async () => {
      await render(<Bar labels={false} linkProps={{ 'aria-label': 'Destination' }} />)

      expect(link('home')).not.toHaveAttribute('aria-labelledby')
      expect(screen.getAllByRole('link', { name: 'Destination' })).toHaveLength(3)
    })

    it('describes a Link by its Badge with aria-describedby', async () => {
      await render(<Bar />)

      expect(link('inbox')).toHaveAttribute('aria-describedby', badge().id)
      expect(badge().id).not.toBe('')
      expect(link('inbox')).toHaveAccessibleDescription('3')
      expect(link('inbox')).toHaveAccessibleName('Inbox')
      expect(link('home')).not.toHaveAttribute('aria-describedby')
    })

    it('adds aria-describedby with a Badge and removes it with the Badge', async () => {
      const { setProps } = await render(<Bar badge={false} />)
      expect(link('inbox')).not.toHaveAttribute('aria-describedby')

      await setProps({ badge: true })
      expect(link('inbox')).toHaveAttribute('aria-describedby', badge().id)

      await setProps({ badge: false })
      expect(link('inbox')).not.toHaveAttribute('aria-describedby')
      expect(link('inbox')).toHaveAccessibleDescription('')
    })

    it('adds aria-labelledby with a Label and removes it with the Label', async () => {
      const { setProps } = await render(<Bar labels={false} linkProps={{ 'aria-label': 'Go' }} />)
      expect(link('home')).not.toHaveAttribute('aria-labelledby')

      await setProps({ labels: true })
      expect(link('home')).toHaveAttribute('aria-labelledby', label('home').id)

      await setProps({ labels: false })
      expect(link('home')).not.toHaveAttribute('aria-labelledby')
    })

    it('writes no live region on the Badge', async () => {
      await render(<Bar />)

      expect(badge()).not.toHaveAttribute('aria-live')
      expect(badge()).not.toHaveAttribute('role')
    })
  })

  describe('prop: navigationKeys', () => {
    it('moves focus to the next Link with ArrowRight and back with ArrowLeft', async () => {
      const onClick = vi.fn()
      await render(<Bar linkProps={{ onClick }} />)
      await focus(link('home'))

      expect(await press(link('home'), 'ArrowRight')).toBe(false)
      expect(link('inbox')).toHaveFocus()
      await press(link('inbox'), 'ArrowRight')
      expect(link('profile')).toHaveFocus()
      await press(link('profile'), 'ArrowLeft')
      expect(link('inbox')).toHaveFocus()
      expect(onClick).not.toHaveBeenCalled()
    })

    it('moves focus to the first Link with Home and to the last with End', async () => {
      await render(<Bar />)
      await focus(link('inbox'))

      expect(await press(link('inbox'), 'End')).toBe(false)
      expect(link('profile')).toHaveFocus()
      await press(link('profile'), 'Home')
      expect(link('home')).toHaveFocus()
    })

    it('does not wrap past the last or the first Link', async () => {
      await render(<Bar />)
      await focus(link('profile'))
      await press(link('profile'), 'ArrowRight')
      expect(link('profile')).toHaveFocus()

      await focus(link('home'))
      await press(link('home'), 'ArrowLeft')
      expect(link('home')).toHaveFocus()
    })

    it('swaps ArrowLeft and ArrowRight in a right-to-left layout', async () => {
      await render(<Bar rootProps={{ style: { direction: 'rtl' } }} />)
      await focus(link('inbox'))

      await press(link('inbox'), 'ArrowLeft')
      expect(link('profile')).toHaveFocus()
      await press(link('profile'), 'ArrowRight')
      expect(link('inbox')).toHaveFocus()
    })

    it('keeps Home and End as the first and the last Link in a right-to-left layout', async () => {
      await render(<Bar rootProps={{ style: { direction: 'rtl' } }} />)
      await focus(link('inbox'))

      await press(link('inbox'), 'Home')
      expect(link('home')).toHaveFocus()
      await press(link('home'), 'End')
      expect(link('profile')).toHaveFocus()
    })

    it('reaches a trigger in an Item without a Link, and comes back', async () => {
      await render(
        <Bar>
          <Trigger />
        </Bar>,
      )
      await focus(link('profile'))

      await press(link('profile'), 'ArrowRight')
      expect(byTestId('more')).toHaveFocus()
      await press(byTestId('more'), 'ArrowLeft')
      expect(link('profile')).toHaveFocus()
      await press(link('profile'), 'End')
      expect(byTestId('more')).toHaveFocus()
      await press(byTestId('more'), 'Home')
      expect(link('home')).toHaveFocus()
    })

    it('does not wrap from a trigger at the end', async () => {
      await render(
        <Bar>
          <Trigger />
        </Bar>,
      )
      await focus(byTestId('more'))

      await press(byTestId('more'), 'ArrowRight')

      expect(byTestId('more')).toHaveFocus()
    })

    it.each([
      { name: 'Shift', init: { shiftKey: true } },
      { name: 'Control', init: { ctrlKey: true } },
      { name: 'Alt', init: { altKey: true } },
      { name: 'Meta', init: { metaKey: true } },
    ])('ignores ArrowRight with $name held', async ({ init }) => {
      await render(<Bar />)
      await focus(link('home'))

      expect(await press(link('home'), 'ArrowRight', init)).toBe(true)
      expect(link('home')).toHaveFocus()

      expect(await press(link('home'), 'ArrowRight')).toBe(false)
      expect(link('inbox')).toHaveFocus()
    })

    it.each(['Home', 'End'])('ignores %s with Control held', async (key) => {
      await render(<Bar />)
      await focus(link('inbox'))

      expect(await press(link('inbox'), key, { ctrlKey: true })).toBe(true)
      expect(link('inbox')).toHaveFocus()
    })

    it.each(['ArrowUp', 'ArrowDown', ' ', 'PageDown'])('leaves %s to the page', async (key) => {
      await render(<Bar />)
      await focus(link('inbox'))

      expect(await press(link('inbox'), key)).toBe(true)
      expect(link('inbox')).toHaveFocus()
    })

    it('leaves the keys alone with navigationKeys off', async () => {
      await render(<Bar rootProps={{ navigationKeys: false }} />)
      await focus(link('home'))

      expect(await press(link('home'), 'ArrowRight')).toBe(true)
      expect(link('home')).toHaveFocus()
      expect(await press(link('home'), 'End')).toBe(true)
      expect(link('home')).toHaveFocus()
    })

    it('does not move focus when a key comes from an element that is not an Item', async () => {
      await render(
        <div>
          <Bar />
          <button type="button" data-testid="outside">
            outside
          </button>
        </div>,
      )
      await focus(byTestId('outside'))

      expect(await press(byTestId('outside'), 'ArrowRight')).toBe(true)
      expect(byTestId('outside')).toHaveFocus()
    })

    it('keeps every Link a tab stop', async () => {
      const { user } = await render(<Bar />)

      await user.tab()
      expect(link('home')).toHaveFocus()
      await user.tab()
      expect(link('inbox')).toHaveFocus()
      await user.tab()
      expect(link('profile')).toHaveFocus()
      expect(link('inbox')).not.toHaveAttribute('tabindex', '-1')
    })
  })

  describe('prop: collapseOnScroll', () => {
    it('never collapses by default', async () => {
      mockLayout()
      const scroller = createScroller()
      await render(<Bar rootProps={{ scrollContainer: scroller.element }} />)

      await scroller.scrollTo(400)
      await scroller.scrollTo(900)

      expect(collapsed()).toBe(false)
    })

    it('collapses with down once the content scrolls down by more than the height of the bar', async () => {
      mockLayout()
      const scroller = createScroller()
      await render(
        <Bar rootProps={{ collapseOnScroll: 'down', scrollContainer: scroller.element }} />,
      )

      await scroller.scrollTo(HEIGHT - 4)
      expect(collapsed()).toBe(false)

      await scroller.scrollTo(HEIGHT + 20)
      expect(collapsed()).toBe(true)
    })

    it('does not collapse with down when the content scrolls up', async () => {
      mockLayout()
      const scroller = createScroller(900)
      await render(
        <Bar rootProps={{ collapseOnScroll: 'down', scrollContainer: scroller.element }} />,
      )

      await scroller.scrollTo(600)
      await scroller.scrollTo(300)
      expect(collapsed()).toBe(false)

      await scroller.scrollTo(500)
      await scroller.scrollTo(700)
      expect(collapsed()).toBe(true)
    })

    it('collapses with up once the content scrolls up by more than the height of the bar', async () => {
      mockLayout()
      const scroller = createScroller(SCROLL.maxScroll)
      await render(
        <Bar rootProps={{ collapseOnScroll: 'up', scrollContainer: scroller.element }} />,
      )

      await scroller.scrollTo(SCROLL.maxScroll - 20)
      expect(collapsed()).toBe(false)

      await scroller.scrollTo(SCROLL.maxScroll - HEIGHT - 20)
      expect(collapsed()).toBe(true)
    })

    it('does not collapse with up when the content scrolls down', async () => {
      mockLayout()
      const scroller = createScroller(300)
      await render(
        <Bar rootProps={{ collapseOnScroll: 'up', scrollContainer: scroller.element }} />,
      )

      await scroller.scrollTo(600)
      await scroller.scrollTo(900)
      expect(collapsed()).toBe(false)

      await scroller.scrollTo(700)
      await scroller.scrollTo(500)
      expect(collapsed()).toBe(true)
    })

    it('expands when the content scrolls back past the threshold', async () => {
      mockLayout()
      const scroller = createScroller()
      await render(
        <Bar rootProps={{ collapseOnScroll: 'down', scrollContainer: scroller.element }} />,
      )
      await scroller.scrollTo(300)
      expect(collapsed()).toBe(true)

      await scroller.scrollTo(296)
      expect(collapsed()).toBe(true)

      await scroller.scrollTo(280)
      expect(collapsed()).toBe(false)
    })

    it('expands at the other end of the content', async () => {
      mockLayout()
      const scroller = createScroller()
      await render(
        <Bar rootProps={{ collapseOnScroll: 'down', scrollContainer: scroller.element }} />,
      )
      await scroller.scrollTo(300)
      expect(collapsed()).toBe(true)

      await scroller.scrollTo(SCROLL.maxScroll)

      expect(collapsed()).toBe(false)
    })

    it('expands with up at the other end of the content', async () => {
      mockLayout()
      const scroller = createScroller(SCROLL.maxScroll)
      await render(
        <Bar rootProps={{ collapseOnScroll: 'up', scrollContainer: scroller.element }} />,
      )
      await scroller.scrollTo(SCROLL.maxScroll - 300)
      expect(collapsed()).toBe(true)

      await scroller.scrollTo(0)

      expect(collapsed()).toBe(false)
    })

    it('follows the container a function returns', async () => {
      mockLayout()
      const scroller = createScroller()
      await render(
        <Bar rootProps={{ collapseOnScroll: 'down', scrollContainer: () => scroller.element }} />,
      )

      await scroller.scrollTo(300)

      expect(collapsed()).toBe(true)
    })

    it('follows the document when no container is given', async () => {
      mockLayout()
      const scroller = createScroller(0, document.scrollingElement ?? document.documentElement)
      await render(<Bar rootProps={{ collapseOnScroll: 'down' }} />)

      await scroller.scrollTo(300, window)

      expect(collapsed()).toBe(true)
    })

    it('follows the document when it is given as the container', async () => {
      mockLayout()
      const page = document.scrollingElement ?? document.documentElement
      const scroller = createScroller(0, page)
      await render(<Bar rootProps={{ collapseOnScroll: 'down', scrollContainer: page }} />)

      await scroller.scrollTo(300, window)

      expect(collapsed()).toBe(true)
    })

    it('follows a column-reverse container, whose scrollTop is negative', async () => {
      mockLayout()
      const scroller = createScroller()
      ;(scroller.element as HTMLElement).style.cssText =
        'display: flex; flex-direction: column-reverse'
      await render(
        <Bar rootProps={{ collapseOnScroll: 'up', scrollContainer: scroller.element }} />,
      )

      await scroller.scrollTo(-300)
      expect(collapsed()).toBe(true)

      await scroller.scrollTo(0)
      expect(collapsed()).toBe(false)
    })

    it('expands on a collapsed bar when collapseOnScroll becomes never', async () => {
      mockLayout()
      const scroller = createScroller()
      const { setProps } = await render(
        <Bar rootProps={{ collapseOnScroll: 'down', scrollContainer: scroller.element }} />,
      )
      await scroller.scrollTo(300)
      expect(collapsed()).toBe(true)

      await setProps({
        rootProps: { collapseOnScroll: 'never', scrollContainer: scroller.element },
      })

      expect(collapsed()).toBe(false)
      await scroller.scrollTo(900)
      expect(collapsed()).toBe(false)
    })

    describe('expanding a collapsed bar', () => {
      async function collapse(extra: Record<string, unknown> = {}) {
        mockLayout()
        const scroller = createScroller()
        const result = await render(
          <Bar
            active="home"
            rootProps={{ collapseOnScroll: 'down', scrollContainer: scroller.element, ...extra }}
          />,
        )
        await scroller.scrollTo(300)
        expect(collapsed()).toBe(true)
        return { ...result, scroller }
      }

      it('expands when focus enters the Root', async () => {
        await collapse()

        await focus(link('profile'))

        expect(collapsed()).toBe(false)
      })

      it('expands on a press inside the Root and leaves the press uncancelled', async () => {
        await collapse()

        const unprevented = await fireEvent.pointerDown(icon('inbox'), {
          pointerType: 'touch',
          pointerId: 1,
          isPrimary: true,
          button: 0,
        })

        expect(unprevented).toBe(true)
        expect(collapsed()).toBe(false)
      })

      it('still follows the Link a press lands on', async () => {
        const onClick = vi.fn()
        const { user } = await collapse()
        link('inbox').addEventListener('click', (event) => {
          event.preventDefault()
          onClick()
        })

        await user.click(link('inbox'))

        expect(onClick).toHaveBeenCalledTimes(1)
        expect(collapsed()).toBe(false)
      })

      it('expands when the active Link changes', async () => {
        const { setProps } = await collapse()

        await setProps({ active: 'profile' })
        await settle()

        expect(collapsed()).toBe(false)
      })

      it('collapses again only after another height of the bar of scrolling', async () => {
        const { scroller } = await collapse()
        await focus(link('home'))
        expect(collapsed()).toBe(false)

        await scroller.scrollTo(300 + HEIGHT - 4)
        expect(collapsed()).toBe(false)

        await scroller.scrollTo(300 + HEIGHT + 20)
        expect(collapsed()).toBe(true)
      })
    })

    it('never makes the bar or its Items inert, hidden or out of the tab order while collapsed', async () => {
      mockLayout()
      const scroller = createScroller()
      await render(
        <Bar
          active="home"
          rootProps={{ collapseOnScroll: 'down', scrollContainer: scroller.element }}
        />,
      )
      await scroller.scrollTo(300)
      expect(collapsed()).toBe(true)

      const parts = [
        root(),
        list(),
        ...(['home', 'inbox', 'profile'] as const).flatMap((name) => [
          item(name),
          link(name),
          icon(name),
          label(name),
        ]),
      ]
      for (const part of parts) {
        expect(part).not.toHaveAttribute('inert')
        expect(part).not.toHaveAttribute('hidden')
        expect(part.closest('[inert], [hidden]')).toBe(null)
        if (part !== icon('home') && part !== icon('inbox') && part !== icon('profile')) {
          expect(part.closest('[aria-hidden="true"]')).toBe(null)
        }
      }
      expect(screen.getByRole('navigation', { name: 'Main' })).toBe(root())
      expect(screen.getAllByRole('link')).toHaveLength(3)
      for (const name of ['home', 'inbox', 'profile'] as const) {
        expect(link(name)).not.toHaveAttribute('tabindex', '-1')
      }
    })
  })

  describe('data-keyboard-open', () => {
    it('is not there before anything is focused', async () => {
      mockViewport({ visualHeight: 450 })
      await render(
        <div>
          <Bar />
          <Fields />
        </div>,
      )

      expect(keyboardOpen()).toBe(false)
    })

    it.each([
      { name: 'a text input', testId: 'text' },
      { name: 'a textarea', testId: 'area' },
    ])('is set while $name has focus and the visual viewport is shorter', async ({ testId }) => {
      mockViewport({ visualHeight: 450 })
      await render(
        <div>
          <Bar />
          <Fields />
        </div>,
      )

      await focus(byTestId(testId))

      expect(keyboardOpen()).toBe(true)
    })

    it('is not set when the visual viewport is as tall as the layout viewport', async () => {
      mockViewport()
      await render(
        <div>
          <Bar />
          <Fields />
        </div>,
      )

      await focus(byTestId('text'))

      expect(keyboardOpen()).toBe(false)
    })

    it('is not set while a Link has focus, whatever the viewport', async () => {
      mockViewport({ visualHeight: 450 })
      await render(<Bar />)

      await focus(link('home'))

      expect(keyboardOpen()).toBe(false)
    })

    it('is not set while a checkbox has focus, whatever the viewport', async () => {
      mockViewport({ visualHeight: 450 })
      await render(
        <div>
          <Bar />
          <Fields />
        </div>,
      )

      await focus(byTestId('check'))

      expect(keyboardOpen()).toBe(false)
    })

    it('is removed when focus leaves the editable element', async () => {
      mockViewport({ visualHeight: 450 })
      await render(
        <div>
          <Bar />
          <Fields />
        </div>,
      )
      await focus(byTestId('text'))
      expect(keyboardOpen()).toBe(true)

      await blur(byTestId('text'))

      expect(keyboardOpen()).toBe(false)
    })

    it('follows the visual viewport as it resizes', async () => {
      const viewport = mockViewport()
      await render(
        <div>
          <Bar />
          <Fields />
        </div>,
      )
      await focus(byTestId('text'))
      expect(keyboardOpen()).toBe(false)

      await viewport.resize({ visualHeight: 450 })
      expect(keyboardOpen()).toBe(true)

      await viewport.resize({ visualHeight: 800 })
      expect(keyboardOpen()).toBe(false)
    })

    it('does not infer a keyboard from a shorter viewport for a read-only field', async () => {
      const viewport = mockViewport()
      await render(
        <div>
          <Bar />
          <input readOnly data-testid="readonly" value="Invoice" />
        </div>,
      )
      await focus(byTestId('readonly'))
      await viewport.resize({ visualHeight: 450 })
      expect(keyboardOpen()).toBe(false)
    })

    it('clears a reported keyboard when it closes while zoomed', async () => {
      const viewport = mockViewport()
      viewport.withVirtualKeyboard()
      await render(
        <div>
          <Bar />
          <Fields />
        </div>,
      )
      await focus(byTestId('text'))
      await viewport.resize({ scale: 2, visualHeight: 400 })
      await viewport.geometryChange(300)
      expect(keyboardOpen()).toBe(true)
      await viewport.geometryChange(0)
      expect(keyboardOpen()).toBe(false)
    })

    it('ignores a pinch zoom', async () => {
      const viewport = mockViewport({ visualHeight: 450 })
      await render(
        <div>
          <Bar />
          <Fields />
        </div>,
      )
      await viewport.resize({ scale: 2 })

      await focus(byTestId('text'))
      expect(keyboardOpen()).toBe(false)

      await viewport.resize({ scale: 1 })
      expect(keyboardOpen()).toBe(true)
    })

    it('is set when the layout viewport is shorter than the largest it has been at the same width', async () => {
      const viewport = mockViewport({ visualHeight: null })
      await render(
        <div>
          <Bar />
          <Fields />
        </div>,
      )
      await focus(byTestId('text'))
      expect(keyboardOpen()).toBe(false)

      await viewport.resize({ innerHeight: 450 })
      expect(keyboardOpen()).toBe(true)

      await viewport.resize({ innerHeight: 800 })
      expect(keyboardOpen()).toBe(false)
    })

    it('is not set by a rotation that shortens the layout viewport', async () => {
      const viewport = mockViewport({ visualHeight: null })
      await render(
        <div>
          <Bar />
          <Fields />
        </div>,
      )

      await viewport.resize({ innerWidth: 800, innerHeight: 400 })
      await focus(byTestId('text'))

      expect(keyboardOpen()).toBe(false)
    })

    it('is set while the VirtualKeyboard API reports a keyboard and removed when it does not', async () => {
      const viewport = mockViewport()
      viewport.withVirtualKeyboard()
      await render(
        <div>
          <Bar />
          <Fields />
        </div>,
      )
      await focus(byTestId('text'))
      expect(keyboardOpen()).toBe(false)

      await viewport.geometryChange(300)
      expect(keyboardOpen()).toBe(true)

      await viewport.geometryChange(0)
      expect(keyboardOpen()).toBe(false)
    })
  })

  describe('--bottom-navigation-height', () => {
    it('is written on the document element with the height of the bar', async () => {
      mockLayout()
      expect(heightVariable()).toBe('')

      await render(<Bar />)

      expect(heightVariable()).toBe(`${HEIGHT}px`)
    })

    it('follows the bar when it resizes', async () => {
      mockLayout()
      await render(<Bar />)

      await resizeRoot(96)

      expect(heightVariable()).toBe('96px')
    })

    it('keeps the expanded height while the bar is collapsed and measures again when it expands', async () => {
      mockLayout()
      const scroller = createScroller()
      await render(
        <Bar rootProps={{ collapseOnScroll: 'down', scrollContainer: scroller.element }} />,
      )
      await scroller.scrollTo(300)
      expect(collapsed()).toBe(true)

      await resizeRoot(24)
      expect(heightVariable()).toBe(`${HEIGHT}px`)

      await focus(link('home'))
      expect(collapsed()).toBe(false)
      expect(heightVariable()).toBe('24px')
    })

    it('is removed when the bar unmounts', async () => {
      mockLayout()
      const { unmount } = await render(<Bar />)
      expect(heightVariable()).toBe(`${HEIGHT}px`)

      await unmount()

      expect(heightVariable()).toBe('')
    })
  })

  describe('server rendering', () => {
    it('renders the nav, the list, the links, aria-current and data-active', async () => {
      const { container } = await renderToString(<Bar active="inbox" />)

      const nav = container.querySelector('nav') as HTMLElement
      expect(nav).not.toBe(null)
      expect(nav.querySelector('ul')).not.toBe(null)
      expect(nav.querySelectorAll('li')).toHaveLength(3)
      expect(nav.querySelectorAll('a[href]')).toHaveLength(3)
      const current = nav.querySelectorAll('[aria-current="page"]')
      expect(current).toHaveLength(1)
      expect(current[0]).toBe(nav.querySelector('a[href="#inbox"]'))
      expect(current[0]).toHaveAttribute('data-active')
      expect(nav.querySelectorAll('a[data-active]')).toHaveLength(1)
    })

    it('renders no data-collapsed and no data-keyboard-open', async () => {
      const { container } = await renderToString(
        <Bar active="home" rootProps={{ collapseOnScroll: 'down' }} />,
      )

      const nav = container.querySelector('nav') as HTMLElement
      expect(nav).not.toHaveAttribute('data-collapsed')
      expect(nav).not.toHaveAttribute('data-keyboard-open')
    })
  })

  describe('development warnings', () => {
    useWarningClock()

    it('does not warn for a bar of three named links with one current page', async () => {
      await expect(async () => {
        await render(<Bar active="home" />)
        await tick(1)
      }).not.toWarnDev()
    })

    it('does not warn for an icon-only Link named by aria-label', async () => {
      await expect(async () => {
        await render(<Bar labels={false} active="home" linkProps={{ 'aria-label': 'Go' }} />)
        await tick(1)
      }).not.toWarnDev()
    })

    it('warns when more than one Link is active', async () => {
      await expect(async () => {
        await render(<Bar active={['home', 'inbox']} />)
        await tick(1)
      }).toWarnDev('more than one Link is `active`')
    })

    it('warns when more than five Items are rendered, a trigger included', async () => {
      await expect(async () => {
        await render(
          <Bar>
            <Trigger />
            <Extra />
            <Extra />
          </Bar>,
        )
        await tick(1)
      }).toWarnDev('more than 5 Items')
    })

    it('does not warn for five Items', async () => {
      await expect(async () => {
        await render(
          <Bar>
            <Trigger />
            <Extra />
          </Bar>,
        )
        await tick(1)
      }).not.toWarnDev()
    })

    it('warns when a Link renders an a without href', async () => {
      await expect(async () => {
        await render(<Bar linkProps={{ href: undefined }} />)
        await tick(1)
      }).toWarnDev('without `href`')
    })

    it('warns when a Link has no accessible name', async () => {
      await expect(async () => {
        await render(<Bar labels={false} />)
        await tick(1)
      }).toWarnDev('no accessible name')
    })

    it('warns when a second Root is mounted in the document', async () => {
      await expect(async () => {
        await render(
          <div>
            <Bar />
            <Bar />
          </div>,
        )
        await tick(1)
      }).toWarnDev('second Root')
    })
  })
})
