import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen } from '@mui/internal-test-utils'
import { cssVariable, settle, tick, useWarningClock } from '../neutral/timing'
import { runScripts } from '../overflow-list/fixtures'
import {
  FEW,
  MANY,
  More,
  Nav,
  NestedMore,
  Provided,
  ariaAttributes,
  byTestId,
  edges,
  expectOver,
  focus,
  indicator,
  isInView,
  isWeb,
  item,
  layout,
  link,
  list,
  press,
  record,
  root,
  useStyles,
} from './fixtures'

/**
 * The behavior tests of SectionNav. Upstream has no section navigation, so this file is the spec: it
 * is written once in the neutral form and runs on every adapter and on the React mirror.
 *
 * jsdom has no layout: the Indicator's place, the scroll to the active Link and the overflow edges
 * run in the browsers only.
 */

const VARIABLES = ['left', 'right', 'top', 'bottom', 'width', 'height'].map(
  (side) => `--active-link-${side}`,
)

const BY_RIGHT = { left: 'auto', right: 'var(--active-link-right)' }

const FONT = new URL('../segment-group/paper-mono.woff2', import.meta.url).href

const visibleLinks = () => screen.getAllByRole('link').map((element) => element.textContent)

/** Hydrates and lets the first measure land inside the same `act` scope. */
const hydrateMeasured = (hydrate: () => unknown) =>
  act(async () => {
    await hydrate()
    await new Promise((resolve) => setTimeout(resolve, 50))
  })

describe('<SectionNav />', () => {
  const { render, renderToString } = createRenderer()
  useStyles()

  describe('markup', () => {
    it('renders a nav, a ul, an li around each a, and an li as the Indicator', async () => {
      await render(<Nav />)

      expect(root().tagName).toBe('NAV')
      expect(list().tagName).toBe('UL')
      expect(item('code').tagName).toBe('LI')
      expect(link('code').tagName).toBe('A')
      expect(link('code').parentElement).toBe(item('code'))
      expect(indicator().tagName).toBe('LI')
      expect(indicator().parentElement).toBe(list())
    })

    it('is a navigation landmark named by the app, a list of three items and three links', async () => {
      await render(<Nav />)

      expect(screen.getByRole('navigation', { name: 'Repository' })).toBe(root())
      expect(screen.getAllByRole('list')).toHaveLength(1)
      expect(screen.getAllByRole('listitem')).toHaveLength(3)
      expect(screen.getAllByRole('link')).toHaveLength(3)
    })

    it('gives the landmark no name of its own', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      try {
        await render(<Nav rootProps={{ 'aria-label': undefined }} />)

        expect(root()).not.toHaveAttribute('aria-label')
        expect(root()).not.toHaveAttribute('aria-labelledby')
        await new Promise((resolve) => setTimeout(resolve, 10))
      } finally {
        warn.mockRestore()
      }
    })

    it('gives the List and the Items no aria attribute and no role', async () => {
      await render(<Nav />)

      expect(ariaAttributes(list())).toEqual([])
      expect(ariaAttributes(item('code'))).toEqual([])
    })

    it('hides the Indicator from assistive technology', async () => {
      await render(<Nav />)

      expect(indicator()).toHaveAttribute('role', 'presentation')
      expect(indicator()).toHaveAttribute('aria-hidden', 'true')
    })

    it('counts the text of a counter in the name of the Link', async () => {
      await render(<Nav counts={{ issues: ' 12' }} />)

      expect(screen.getByRole('link', { name: 'Issues 12' })).toBe(link('issues'))
    })

    it('keeps the props and the attributes of a Link rendered through render', async () => {
      await render(<Nav linkProps={{ render: <a data-routed="" />, className: 'routed' }} />)

      expect(link('code')).toHaveAttribute('data-routed')
      expect(link('code')).toHaveAttribute('href', '#code')
      expect(link('code')).toHaveAttribute('aria-current', 'page')
      expect(link('code')).toHaveAttribute('data-active')
      expect(link('code')).toHaveClass('routed')
    })

    it('hands the Item and the Link their active state and the List and the Indicator theirs', async () => {
      await render(
        <Nav
          listProps={{
            className: (state: { overflowXStart: boolean; overflowXEnd: boolean }) =>
              `start-${state.overflowXStart} end-${state.overflowXEnd}`,
          }}
          itemProps={{ className: (state: { active: boolean }) => `item-${state.active}` }}
          linkProps={{ className: (state: { active: boolean }) => `link-${state.active}` }}
          indicatorProps={{
            className: (state: { resizing: boolean }) => `resizing-${state.resizing}`,
          }}
        />,
      )
      await settle()

      expect(list()).toHaveClass('start-false', 'end-false')
      expect(item('code')).toHaveClass('item-true')
      expect(item('issues')).toHaveClass('item-false')
      expect(link('code')).toHaveClass('link-true')
      expect(link('issues')).toHaveClass('link-false')
      expect(indicator()).toHaveClass('resizing-false')
    })
  })

  describe('prop: active', () => {
    it('marks the Link as the current page, and it and its Item with data-active', async () => {
      await render(<Nav active="issues" />)

      expect(link('issues')).toHaveAttribute('aria-current', 'page')
      expect(link('issues')).toHaveAttribute('data-active')
      expect(item('issues')).toHaveAttribute('data-active')
      for (const id of ['code', 'settings']) {
        expect(link(id)).not.toHaveAttribute('aria-current')
        expect(link(id)).not.toHaveAttribute('data-active')
        expect(item(id)).not.toHaveAttribute('data-active')
      }
    })

    it('marks no Link when none is active', async () => {
      await render(<Nav active={null} />)

      for (const id of FEW) {
        expect(link(id)).not.toHaveAttribute('aria-current')
        expect(item(id)).not.toHaveAttribute('data-active')
      }
    })

    it('follows a change and the removal of active', async () => {
      const { setProps } = await render(<Nav active="code" />)
      expect(link('code')).toHaveAttribute('aria-current', 'page')

      await setProps({ active: 'settings' })
      await settle()

      expect(link('code')).not.toHaveAttribute('aria-current')
      expect(item('code')).not.toHaveAttribute('data-active')
      expect(link('settings')).toHaveAttribute('aria-current', 'page')
      expect(item('settings')).toHaveAttribute('data-active')

      await setProps({ active: null })
      await settle()

      expect(link('settings')).not.toHaveAttribute('aria-current')
      expect(item('settings')).not.toHaveAttribute('data-active')
    })

    it.each([
      { name: 'location', given: 'location', expected: 'location' },
      { name: 'true', given: true, expected: 'true' },
    ])('writes an aria-current of $name from the app instead of page', async (row) => {
      await render(<Nav linkProps={{ 'aria-current': row.given }} />)

      expect(link('code')).toHaveAttribute('aria-current', row.expected)
      expect(link('code')).toHaveAttribute('data-active')
    })
  })

  describe('prop: navigationKeys', () => {
    it('moves focus to the next Link with ArrowRight and back with ArrowLeft, without clicking', async () => {
      const onClick = vi.fn()
      await render(<Nav linkProps={{ onClick }} />)
      await focus(link('code'))

      expect(await press(link('code'), 'ArrowRight')).toBe(false)
      expect(link('issues')).toHaveFocus()
      await press(link('issues'), 'ArrowRight')
      expect(link('settings')).toHaveFocus()
      await press(link('settings'), 'ArrowLeft')
      expect(link('issues')).toHaveFocus()
      expect(onClick).not.toHaveBeenCalled()
    })

    it('moves focus to the first Link with Home and to the last with End', async () => {
      await render(<Nav />)
      await focus(link('issues'))

      expect(await press(link('issues'), 'End')).toBe(false)
      expect(link('settings')).toHaveFocus()
      expect(await press(link('settings'), 'Home')).toBe(false)
      expect(link('code')).toHaveFocus()
    })

    it('does not wrap past the last or the first Link', async () => {
      await render(<Nav />)
      await focus(link('settings'))
      await press(link('settings'), 'ArrowRight')
      expect(link('settings')).toHaveFocus()

      await focus(link('code'))
      await press(link('code'), 'ArrowLeft')
      expect(link('code')).toHaveFocus()
    })

    it('swaps ArrowLeft and ArrowRight, and keeps Home and End, right to left', async () => {
      await render(<Nav rootProps={{ style: { direction: 'rtl' } }} />)
      await focus(link('issues'))

      await press(link('issues'), 'ArrowLeft')
      expect(link('settings')).toHaveFocus()
      await press(link('settings'), 'ArrowRight')
      expect(link('issues')).toHaveFocus()
      await press(link('issues'), 'Home')
      expect(link('code')).toHaveFocus()
      await press(link('code'), 'End')
      expect(link('settings')).toHaveFocus()
    })

    it.each([
      { name: 'Shift', init: { shiftKey: true } },
      { name: 'Control', init: { ctrlKey: true } },
      { name: 'Alt', init: { altKey: true } },
      { name: 'Meta', init: { metaKey: true } },
    ])('leaves ArrowRight and End with $name held to the page', async ({ init }) => {
      await render(<Nav />)
      await focus(link('code'))

      expect(await press(link('code'), 'ArrowRight', init)).toBe(true)
      expect(await press(link('code'), 'End', init)).toBe(true)
      expect(link('code')).toHaveFocus()

      expect(await press(link('code'), 'ArrowRight')).toBe(false)
      expect(link('issues')).toHaveFocus()
    })

    it.each(['ArrowUp', 'ArrowDown', ' ', 'PageDown'])('leaves %s to the page', async (key) => {
      await render(<Nav />)
      await focus(link('issues'))

      expect(await press(link('issues'), key)).toBe(true)
      expect(link('issues')).toHaveFocus()
    })

    it('leaves the keys alone when false', async () => {
      await render(<Nav rootProps={{ navigationKeys: false }} />)
      await focus(link('code'))

      expect(await press(link('code'), 'ArrowRight')).toBe(true)
      expect(await press(link('code'), 'End')).toBe(true)
      expect(link('code')).toHaveFocus()
    })

    it('reaches the trigger of an entry without a Link, and comes back', async () => {
      await render(<Nav trigger />)
      await focus(link('settings'))

      await press(link('settings'), 'ArrowRight')
      expect(byTestId('more')).toHaveFocus()
      await press(byTestId('more'), 'ArrowRight')
      expect(byTestId('more')).toHaveFocus()
      await press(byTestId('more'), 'ArrowLeft')
      expect(link('settings')).toHaveFocus()
      await press(link('settings'), 'End')
      expect(byTestId('more')).toHaveFocus()
      await press(byTestId('more'), 'Home')
      expect(link('code')).toHaveFocus()
    })

    it.each(['hidden', 'inert'])('skips an Item that is %s', async (attribute) => {
      await render(<Nav />)
      item('issues').setAttribute(attribute, '')
      await focus(link('code'))

      await press(link('code'), 'ArrowRight')

      expect(link('settings')).toHaveFocus()
    })

    it('keeps every Link a tab stop, in DOM order before the trigger', async () => {
      const { user } = await render(<Nav trigger />)

      await user.tab()
      expect(link('code')).toHaveFocus()
      await user.tab()
      expect(link('issues')).toHaveFocus()
      await user.tab()
      expect(link('settings')).toHaveFocus()
      await user.tab()
      expect(byTestId('more')).toHaveFocus()
      for (const id of FEW) {
        expect(link(id)).not.toHaveAttribute('tabindex', '-1')
      }
    })

    it('takes no focus on mount', async () => {
      await render(<Nav />)
      await settle()

      expect(document.activeElement).toBe(document.body)
    })
  })

  describe.skipIf(isJSDOM)('the Indicator', () => {
    it('is over the active Link, with the six variables', async () => {
      await render(<Nav active="issues" />)
      await layout()

      expectOver(indicator(), link('issues'), expect)
      for (const name of VARIABLES) {
        expect(cssVariable(indicator(), name)).toMatch(/px$/)
      }
    })

    it('follows a change in inherited direction after mounting', async () => {
      await render(<Nav active="code" />)
      await layout()
      root().dir = 'rtl'
      await layout()
      expectOver(indicator(), link('code'), expect)
    })

    it('follows direction above a mounted Suspense boundary', async () => {
      await render(
        <div data-testid="direction" dir="ltr">
          <React.Suspense fallback={null}>
            <Nav active="code" />
          </React.Suspense>
        </div>,
      )
      await layout()
      byTestId('direction').dir = 'rtl'
      await layout()
      expectOver(indicator(), link('code'), expect)
    })

    it('moves to another active Link with no hidden step and no resize mark', async () => {
      const { setProps } = await render(<Nav active="code" />)
      await layout()
      const bar = indicator()
      const writes = record(bar, () => `${bar.hidden} ${bar.hasAttribute('data-resizing')}`)

      await setProps({ active: 'settings' })
      await layout()
      writes.stop()

      expectOver(indicator(), link('settings'), expect)
      expect(Array.from(new Set(writes.seen))).toEqual(['false false'])
    })

    it('follows a counter that grows before the active Link, marked as a resize and then not', async () => {
      const { setProps } = await render(<Nav active="issues" />)
      await layout()
      const { left } = link('issues').getBoundingClientRect()
      const bar = indicator()
      const writes = record(bar, () => bar.hasAttribute('data-resizing'))

      await setProps({ counts: { code: ' 1,204' } })
      await layout()
      writes.stop()

      expect(link('issues').getBoundingClientRect().left).toBeGreaterThan(left)
      expectOver(indicator(), link('issues'), expect)
      expect(writes.seen).toContain(true)
      expect(indicator()).not.toHaveAttribute('data-resizing')
    })

    it('follows the Links when the List is resized', async () => {
      const stretch = { itemProps: { style: { flex: '1 1 0' } } }
      const { setProps } = await render(<Nav active="settings" {...stretch} />)
      await layout()
      const { width } = link('settings').getBoundingClientRect()

      await setProps({ width: 420 })
      await layout()

      expect(link('settings').getBoundingClientRect().width).toBeLessThan(width)
      expectOver(indicator(), link('settings'), expect)
    })

    it('follows the Links when a web font arrives', async () => {
      await render(<Nav active="settings" listProps={{ style: { position: 'relative' } }} />)
      list().style.fontFamily = 'SectionNavLate, serif'
      await layout()
      const { left } = link('settings').getBoundingClientRect()
      const face = new FontFace('SectionNavLate', `url(${FONT})`)

      try {
        await face.load()
        document.fonts.add(face)
        await layout()

        expect(link('settings').getBoundingClientRect().left).not.toBe(left)
        expectOver(indicator(), link('settings'), expect)
      } finally {
        document.fonts.delete(face)
      }
    })

    it.each([
      { name: 'left to right', direction: 'ltr' },
      { name: 'right to left', direction: 'rtl' },
    ])('is over the active Link of a scrolled strip, $name', async ({ direction }) => {
      await render(
        <Nav
          sections={MANY}
          active="wiki"
          strip
          width={240}
          rootProps={{ style: { width: '240px', direction } }}
        />,
      )
      await layout()

      expect(Math.abs(list().scrollLeft)).toBeGreaterThan(100)
      expectOver(indicator(), link('wiki'), expect)
    })

    it.each([
      { name: 'left to right', direction: 'ltr' },
      { name: 'right to left', direction: 'rtl' },
    ])('is over the active Link when placed by its right side, $name', async ({ direction }) => {
      await render(
        <Nav
          sections={MANY}
          active="wiki"
          strip
          rootProps={{ style: { width: '240px', direction } }}
          indicatorProps={{ style: BY_RIGHT }}
        />,
      )
      await layout()

      expect(list().scrollWidth).toBeGreaterThan(list().clientWidth)
      expectOver(indicator(), link('wiki'), expect)
    })

    it('is hidden with no active Link, and back with one', async () => {
      const { setProps } = await render(<Nav active={null} />)
      await layout()
      expect(indicator()).toHaveAttribute('hidden')

      await setProps({ active: 'issues' })
      await layout()
      expectOver(indicator(), link('issues'), expect)

      await setProps({ active: null })
      await layout()
      expect(indicator()).toHaveAttribute('hidden')
    })

    it('is placed once a nav rendered outside the document is put in it', async () => {
      const container = document.createElement('div')
      try {
        await render(<Nav active="issues" />, { container })
        await settle()
        const bar = container.querySelector('[data-testid="indicator"]') as HTMLElement
        expect(bar.style.getPropertyValue('--active-link-width')).toBe('')

        document.body.appendChild(container)
        await layout()

        expectOver(indicator(), link('issues'), expect)
      } finally {
        container.remove()
      }
    })
  })

  describe.skipIf(isJSDOM)('prop: scrollActiveIntoView', () => {
    const strip = { sections: MANY, strip: true, width: 240 }

    function Below(props: React.ComponentProps<typeof Nav>) {
      return (
        <div>
          <div style={{ height: '3000px' }} />
          <Nav {...props} />
        </div>
      )
    }

    it.each([
      { name: 'a positioned List', placed: true, direction: 'ltr' },
      { name: 'a List with no position', placed: false, direction: 'ltr' },
      { name: 'a List with no position, right to left', placed: false, direction: 'rtl' },
    ])('starts at the active Link in $name, and leaves the page still', async (row) => {
      await render(
        <Below
          {...strip}
          active="projects"
          placed={row.placed}
          rootProps={{ style: { width: '240px', direction: row.direction } }}
        />,
      )
      await layout()

      expect(isInView(list(), link('projects'))).toBe(true)
      expect(isInView(list(), link('code'))).toBe(false)
      expect(window.scrollY).toBe(0)
    })

    it('scrolls to another active Link without moving the page', async () => {
      const { setProps } = await render(<Below {...strip} active="code" placed={false} />)
      await layout()
      expect(isInView(list(), link('wiki'))).toBe(false)

      await setProps({ active: 'wiki' })

      await vi.waitFor(() => expect(isInView(list(), link('wiki'))).toBe(true))
      expect(window.scrollY).toBe(0)
    })

    it('scrolls back to the active Link when the List is resized', async () => {
      const { setProps } = await render(<Nav {...strip} active="projects" />)
      await layout()
      list().scrollLeft = 0
      await layout()
      expect(isInView(list(), link('projects'))).toBe(false)

      await setProps({ width: 200 })
      await layout()

      expect(isInView(list(), link('projects'))).toBe(true)
    })

    it('keeps a focused Link in view when the List is resized', async () => {
      const { setProps } = await render(<Nav {...strip} active="projects" />)
      await layout()
      await focus(link('projects'))
      await press(link('projects'), 'Home')
      await layout()
      expect(link('code')).toHaveFocus()
      expect(isInView(list(), link('code'))).toBe(true)

      await setProps({ width: 200 })
      await layout()

      expect(isInView(list(), link('code'))).toBe(true)
      expect(isInView(list(), link('projects'))).toBe(false)
    })

    it('stays where the reader scrolled it when a counter grows', async () => {
      const { setProps } = await render(<Nav {...strip} active="projects" />)
      await layout()
      list().scrollLeft = 0
      await layout()

      await setProps({ counts: { code: ' 1,204' } })
      await layout()

      expect(list().scrollLeft).toBe(0)
    })

    it('does not scroll when false, and does once turned on', async () => {
      const { setProps } = await render(
        <Nav
          {...strip}
          active="projects"
          rootProps={{ scrollActiveIntoView: false, style: { width: '240px' } }}
        />,
      )
      await layout()
      expect(list().scrollLeft).toBe(0)

      await setProps({ rootProps: { scrollActiveIntoView: true, style: { width: '240px' } } })
      await layout()

      expect(isInView(list(), link('projects'))).toBe(true)
    })
  })

  describe.skipIf(isJSDOM)('overflow edges', () => {
    it.each([
      { name: 'left to right', direction: 'ltr', sign: 1 },
      { name: 'right to left', direction: 'rtl', sign: -1 },
    ])('tells the logical sides that overflow, $name', async ({ direction, sign }) => {
      await render(
        <Nav
          sections={MANY}
          strip
          width={240}
          rootProps={{ style: { width: '240px', direction } }}
        />,
      )
      await layout()
      const max = list().scrollWidth - list().clientWidth
      expect(edges()).toEqual([false, true])

      list().scrollLeft = sign * 100
      await layout()
      expect(edges()).toEqual([true, true])

      list().scrollLeft = sign * max
      await layout()
      expect(edges()).toEqual([true, false])
    })

    it('hands the List the sides that overflow as its state', async () => {
      await render(
        <Nav
          sections={MANY}
          strip
          width={240}
          listProps={{
            className: (state: { overflowXStart: boolean; overflowXEnd: boolean }) =>
              `start-${state.overflowXStart} end-${state.overflowXEnd}`,
          }}
        />,
      )
      await layout()
      expect(list()).toHaveClass('start-false', 'end-true')

      list().scrollLeft = list().scrollWidth
      await layout()

      expect(list()).toHaveClass('start-true', 'end-false')
    })

    it('writes none on a List that overflows without scrolling', async () => {
      await render(<Nav sections={MANY} width={240} />)
      await layout()

      expect(list().scrollWidth).toBeGreaterThan(list().clientWidth)
      expect(edges()).toEqual([false, false])
    })
  })

  describe('with an Overflow List and a Popover', () => {
    const HIDDEN = MANY.slice(2, -1)

    it('keeps a ul of li, with the pinned current section and the hidden links out of the tree', async () => {
      await render(<More active="settings" maxVisibleItems={3} />)
      await layout()

      expect(Array.from(list().children, (child) => child.tagName)).toEqual(
        Array(MANY.length + 2).fill('LI'),
      )
      expect(item('settings')).not.toHaveAttribute('hidden')
      expect(link('settings')).toHaveAttribute('aria-current', 'page')
      expect(item('settings')).toHaveAttribute('data-active')
      expect(item('wiki')).toHaveAttribute('hidden')
      expect(visibleLinks()).toEqual(['Code', 'Issues', 'Settings'])
    })

    it('lists the hidden sections as links in the popup of the More trigger', async () => {
      const { user } = await render(<More active="settings" maxVisibleItems={3} />)
      await layout()

      await user.click(screen.getByRole('button', { name: 'More items' }))

      const popup = await screen.findByTestId('popup')
      expect(Array.from(popup.querySelectorAll('a'), (a) => a.getAttribute('href'))).toEqual(
        HIDDEN.map((id) => `#${id}`),
      )
      expect(popup.querySelector('[aria-current]')).toBe(null)
    })

    it('moves the arrow keys over the hidden Items to the More trigger', async () => {
      await render(<More active="settings" maxVisibleItems={3} />)
      await layout()
      await focus(link('issues'))

      await press(link('issues'), 'ArrowRight')
      expect(link('settings')).toHaveFocus()
      await press(link('settings'), 'ArrowRight')
      expect(byTestId('more')).toHaveFocus()
      await press(byTestId('more'), 'ArrowLeft')
      expect(link('settings')).toHaveFocus()
    })

    it.skipIf(isJSDOM)(
      'sends focus to the More trigger when the focused Link moves into it',
      async () => {
        const { setProps } = await render(<More width={600} />)
        await layout()
        await focus(link('wiki'))

        await setProps({ width: 440 })
        await layout()

        expect(item('wiki')).toHaveAttribute('hidden')
        expect(byTestId('more')).toHaveFocus()
      },
    )

    it.skipIf(isJSDOM)(
      'keeps the Indicator over the pinned current Link as the row fits',
      async () => {
        const { setProps } = await render(<More active="security" width={440} />)
        await layout()
        expect(item('wiki')).toHaveAttribute('hidden')
        expectOver(indicator(), link('security'), expect)

        await setProps({ width: 620 })
        await layout()

        expect(item('wiki')).not.toHaveAttribute('hidden')
        expectOver(indicator(), link('security'), expect)
      },
    )

    it.skipIf(isJSDOM)('hides the Indicator while the current Link is in More', async () => {
      const { setProps } = await render(<More active="code" pin={false} width={440} />)
      await layout()
      expectOver(indicator(), link('code'), expect)

      await setProps({ active: 'security' })
      await layout()

      expect(item('security')).toHaveAttribute('hidden')
      expect(indicator()).toHaveAttribute('hidden')
    })
  })

  describe.skipIf(!isWeb)(
    'with an Overflow List nested in the List, as web components compose it',
    () => {
      it.skipIf(isJSDOM)('moves the arrow keys over the hidden Items to the trigger', async () => {
        await render(<NestedMore active="settings" width={360} />)
        await layout()

        expect(item('wiki')).toHaveAttribute('hidden')
        expect(item('settings')).not.toHaveAttribute('hidden')
        expect(item('pulls')).not.toHaveAttribute('hidden')
        expect(item('actions')).toHaveAttribute('hidden')
        await focus(link('pulls'))
        await press(link('pulls'), 'ArrowRight')
        expect(link('settings')).toHaveFocus()
        await press(link('settings'), 'ArrowRight')
        expect(byTestId('more')).toHaveFocus()
        await press(byTestId('more'), 'Home')
        expect(link('code')).toHaveFocus()
      })

      it.skipIf(isJSDOM)('keeps the Indicator over the pinned current Link', async () => {
        const { setProps } = await render(<NestedMore active="security" width={440} />)
        await layout()
        expect(item('wiki')).toHaveAttribute('hidden')
        expectOver(indicator(), link('security'), expect)

        await setProps({ width: 620 })
        await layout()

        expect(item('wiki')).not.toHaveAttribute('hidden')
        expectOver(indicator(), link('security'), expect)
      })
    },
  )

  describe('server rendering', () => {
    const server = (container: Element, testId: string) =>
      container.querySelector(`[data-testid="${testId}"]`) as HTMLElement

    it('renders the links with the current one marked, and a hidden Indicator without variables', async () => {
      const { container } = await renderToString(<Nav active="issues" />)

      expect(server(container, 'root').tagName).toBe('NAV')
      expect(server(container, 'list').querySelectorAll('a[href]')).toHaveLength(3)
      const current = container.querySelectorAll('[aria-current="page"]')
      expect(current).toHaveLength(1)
      expect(current[0]).toBe(server(container, 'link-issues'))
      expect(current[0]).toHaveAttribute('data-active')
      expect(server(container, 'indicator')).toHaveAttribute('hidden')
      expect(server(container, 'indicator')).toHaveAttribute('aria-hidden', 'true')
      for (const name of VARIABLES) {
        expect(cssVariable(server(container, 'indicator'), name)).toBe('')
      }
      expect(container.querySelector('script')).toBe(null)
    })

    it('renders the script of renderBeforeHydration right after the Indicator', async () => {
      const { container } = await renderToString(
        <Nav indicatorProps={{ renderBeforeHydration: true }} />,
      )

      const script = server(container, 'indicator').nextElementSibling as HTMLScriptElement
      expect(script.tagName).toBe('SCRIPT')
      expect(script.textContent).not.toBe('')
      expect(container.querySelectorAll('script')).toHaveLength(1)
    })

    it.skipIf(!isJSDOM)('gives the script the nonce of the CSP provider', async () => {
      const { container } = await renderToString(
        <Provided nonce="abc123" indicatorProps={{ renderBeforeHydration: true }} />,
      )

      expect(container.querySelector('script')).toHaveAttribute('nonce', 'abc123')
    })

    it.each([
      { name: 'without', renderBeforeHydration: false },
      { name: 'with', renderBeforeHydration: true },
    ])('hydrates $name renderBeforeHydration with no warning', async (row) => {
      const { hydrate } = await renderToString(
        <Nav
          active="issues"
          indicatorProps={{ renderBeforeHydration: row.renderBeforeHydration }}
        />,
      )

      await expect(async () => {
        await expect(async () => {
          await hydrateMeasured(hydrate)
        }).not.toErrorDev()
      }).not.toWarnDev()
      await layout()

      expect(link('issues')).toHaveAttribute('aria-current', 'page')
      expect(item('issues')).toHaveAttribute('data-active')
      if (!isJSDOM) {
        expectOver(indicator(), link('issues'), expect)
      }
    })

    it.skipIf(isJSDOM).each([
      { name: 'and scrolls the strip to the Link', scrollActiveIntoView: true, direction: 'ltr' },
      { name: 'and scrolls it right to left', scrollActiveIntoView: true, direction: 'rtl' },
      { name: 'and leaves the strip at its start', scrollActiveIntoView: false, direction: 'ltr' },
    ])('places the Indicator before hydration $name', async (row) => {
      const { container, hydrate } = await renderToString(
        <Nav
          sections={MANY}
          active="projects"
          strip
          indicatorProps={{ renderBeforeHydration: true }}
          rootProps={{
            scrollActiveIntoView: row.scrollActiveIntoView,
            style: { width: '240px', direction: row.direction },
          }}
        />,
      )
      expect(server(container, 'indicator')).toHaveAttribute('hidden')

      runScripts(container)

      const scroller = server(container, 'list')
      const target = server(container, 'link-projects')
      expectOver(server(container, 'indicator'), target, expect)
      expect(isInView(scroller, target)).toBe(row.scrollActiveIntoView)
      if (!row.scrollActiveIntoView) {
        expect(scroller.scrollLeft).toBe(0)
      }

      await expect(async () => {
        await hydrateMeasured(hydrate)
      }).not.toErrorDev()
      await layout()

      expectOver(indicator(), link('projects'), expect)
    })

    it.skipIf(isJSDOM).each([
      { name: 'left to right', direction: 'ltr' },
      { name: 'right to left', direction: 'rtl' },
    ])('places an Indicator by its right side before hydration, $name', async ({ direction }) => {
      const { container, hydrate } = await renderToString(
        <Nav
          sections={MANY}
          active="projects"
          strip
          indicatorProps={{ renderBeforeHydration: true, style: BY_RIGHT }}
          rootProps={{ style: { width: '240px', direction } }}
        />,
      )

      runScripts(container)

      expectOver(server(container, 'indicator'), server(container, 'link-projects'), expect)

      await hydrateMeasured(hydrate)
      await layout()

      expectOver(indicator(), link('projects'), expect)
    })

    it.skipIf(isJSDOM)(
      'keeps the exact place it measured when it hydrates before the first frame',
      async () => {
        const { container, hydrate } = await renderToString(
          <Nav
            active="settings"
            itemProps={{ style: { width: '70.4px' } }}
            indicatorProps={{ renderBeforeHydration: true }}
          />,
        )
        const left = (element: HTMLElement) =>
          Number.parseFloat(cssVariable(element, '--active-link-left'))

        runScripts(container)
        expect(left(server(container, 'indicator'))).toBe(141)
        await hydrateMeasured(hydrate)
        await layout()

        expect(left(indicator())).toBeCloseTo(140.8, 1)
      },
    )

    it.skipIf(isJSDOM)(
      'is over the current Link before hydration after an Overflow List fitted the row',
      async () => {
        const { container, hydrate } = await renderToString(
          <More active="security" width={360} renderBeforeHydration />,
        )

        runScripts(container)

        expect(server(container, 'item-wiki')).toHaveAttribute('hidden')
        await vi.waitFor(() =>
          expectOver(server(container, 'indicator'), server(container, 'link-security'), expect),
        )

        await expect(async () => {
          await hydrateMeasured(hydrate)
        }).not.toErrorDev()
        await layout()

        expectOver(indicator(), link('security'), expect)
      },
    )
  })

  describe('development warnings', () => {
    useWarningClock()

    it.each([
      { name: 'a named nav with one current page', element: <Nav /> },
      { name: 'a nav with no current page', element: <Nav active={null} /> },
      {
        name: 'a Link named by aria-label alone',
        element: <Nav linkProps={{ 'aria-label': 'Go' }} />,
      },
      {
        name: 'two navs with a current page each',
        element: (
          <div>
            <Nav />
            <Nav rootProps={{ 'aria-label': 'Account' }} />
          </div>
        ),
      },
    ])('does not warn for $name', async ({ element }) => {
      await expect(async () => {
        await render(element)
        await tick(1)
      }).not.toWarnDev()
    })

    it('warns when more than one Link is active', async () => {
      await expect(async () => {
        await render(<Nav active={['code', 'issues']} />)
        await tick(1)
      }).toWarnDev('more than one Link is `active`')
    })

    it('does not count an active Link that is hidden', async () => {
      await expect(async () => {
        await render(<Nav active={['code', 'issues']} />)
        item('code').setAttribute('hidden', '')
        await tick(1)
      }).not.toWarnDev()
    })

    it('warns when the Root has no name', async () => {
      await expect(async () => {
        await render(<Nav rootProps={{ 'aria-label': undefined }} />)
        await tick(1)
      }).toWarnDev('the Root has no accessible name')
    })

    it('warns when a Link renders an a without href', async () => {
      await expect(async () => {
        await render(<Nav linkProps={{ href: undefined }} />)
        await tick(1)
      }).toWarnDev('without `href`')
    })

    it('warns when a Link has no accessible name', async () => {
      await expect(async () => {
        await render(<Nav empty />)
        await tick(1)
      }).toWarnDev('a Link has no accessible name')
    })

    it('does not warn after it is unmounted', async () => {
      await expect(async () => {
        const { unmount } = await render(<Nav rootProps={{ 'aria-label': undefined }} />)
        unmount()
        await tick(1)
      }).not.toWarnDev()
    })
  })
})
