import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import { Combobox } from '@base-ui/react/combobox'
import { CSPProvider } from '@base-ui/react/csp-provider'
import { Drawer } from '@base-ui/react/drawer'
import { Menu } from '@base-ui/react/menu'
import { NavigationMenu } from '@base-ui/react/navigation-menu'
import { Popover } from '@base-ui/react/popover'
import { Sidebar } from '@base-ui/react/sidebar'
import { Sticky } from '@base-ui/react/sticky'
import { STICKY_CSS } from '../../../../packages/ui-core/src/sticky'
import { platform } from '../../../../packages/ui-utils/src/platform'
import {
  Content,
  Header,
  Page,
  Rows,
  bottomOf,
  byTestId,
  createShadowHost,
  focusNow,
  frames,
  hit,
  html,
  isCompact,
  isHidden,
  laidOut,
  press,
  realWait,
  root,
  scrollElement,
  scrollPage,
  shiftOf,
  styleElements,
  tap,
  topOf,
  useHeaderLayout,
  variable,
} from './fixtures'
import type { RowSpec } from './fixtures'

const SERVER_ABSENT = ['data-stuck', 'data-hidden', 'data-shifted', 'data-compact']

const changes = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map(([value, details]) => [value, details.reason])

const browser = async () => (await import('vitest/browser')).userEvent

/** A real pointer or key, in `act` for the adapter to render what it changes. */
const real = async (input: () => Promise<unknown>) => {
  await act(async () => {
    await input()
  })
  await laidOut()
}

const run = async (change: () => void) => {
  await act(async () => {
    change()
  })
  await laidOut()
}

/** Focus that leaves the page where it is. */
const focusInPlace = (element: HTMLElement) => run(() => element.focus({ preventScroll: true }))

const blur = () => run(() => (document.activeElement as HTMLElement | null)?.blur())

const read = (name: string, element: HTMLElement = html()) => variable(element, name)

const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight

/** The page px down to which the Rows cover it. */
const covering = (ids: string[]) => Math.max(0, ...ids.map(bottomOf))

describe('<Header />', () => {
  const { render, renderToString } = createRenderer()
  useHeaderLayout()

  describe('markup', () => {
    it('renders the banner with its Rows, and none of the measured attributes', async () => {
      await render(<Page />)
      await laidOut()

      expect(root()).toBe(screen.getByRole('banner'))
      expect(root()).toHaveAttribute('data-slot', 'header')
      expect(root().matches('header, hamur-header')).toBe(true)
      for (const [id, policy] of [
        ['utility', 'static'],
        ['main', 'sticky'],
        ['departments', 'hide'],
      ]) {
        const row = byTestId(id)
        expect(row).toHaveAttribute('data-slot', 'header-row')
        expect(row).toHaveAttribute('data-scroll-policy', policy)
        expect(row.matches('div, hamur-header-row')).toBe(true)
        for (const name of [...SERVER_ABSENT, 'role', 'tabindex']) {
          expect(row).not.toHaveAttribute(name)
        }
        expect(shiftOf(id)).toBe('')
      }
      expect(root()).not.toHaveAttribute('data-stuck')
    })

    it('renders other elements through render', async () => {
      await render(
        <Header.Root data-testid="header" render={<div aria-label="Site" />}>
          <Header.Row data-testid="main" render={<nav aria-label="Primary" />}>
            Shop
          </Header.Row>
        </Header.Root>,
      )

      expect(root().tagName).toBe('DIV')
      expect(root()).toHaveAttribute('aria-label', 'Site')
      expect(root()).toHaveAttribute('data-slot', 'header')
      expect(byTestId('main').tagName).toBe('NAV')
      expect(byTestId('main')).toHaveAttribute('data-scroll-policy', 'sticky')
    })

    it('hands className the state of each part', async () => {
      await render(
        <Header.Root data-testid="header" className={(state: any) => `stuck-${state.stuck}`}>
          <Header.Row
            data-testid="main"
            scrollPolicy="hide"
            className={(state: any) =>
              `${state.scrollPolicy} hidden-${state.hidden} compact-${state.compact}`
            }
          >
            Shop
          </Header.Row>
        </Header.Root>,
      )
      await laidOut()

      expect(root()).toHaveClass('stuck-false')
      expect(byTestId('main')).toHaveClass('hide', 'hidden-false', 'compact-false')
    })

    it('follows a change of scrollPolicy', async () => {
      const { setProps } = await render(<Page />)
      expect(byTestId('departments')).toHaveAttribute('data-scroll-policy', 'hide')

      await setProps({ departmentsProps: { scrollPolicy: 'compact' } })

      expect(byTestId('departments')).toHaveAttribute('data-scroll-policy', 'compact')
    })
  })

  describe('style element', () => {
    // A fresh shadow root each: a renderer may keep the one style element of a document.
    it('puts its rules, Sticky’s among them, in the root of the element with the CSP nonce', async () => {
      const shadow = createShadowHost()
      try {
        const { unmount } = await render(
          <CSPProvider nonce="header-nonce">
            <Page />
          </CSPProvider>,
          { container: shadow.container },
        )
        await laidOut()

        const styles = styleElements(shadow.shadowRoot)
        expect(styles.length).toBeGreaterThan(0)
        for (const style of styles) {
          expect(style.nonce || style.getAttribute('nonce')).toBe('header-nonce')
        }
        expect(styleElements(shadow.shadowRoot, STICKY_CSS)).toHaveLength(0)
        unmount()
      } finally {
        shadow.remove()
      }
    })

    it('renders no style element when the CSP provider turns them off', async () => {
      const shadow = createShadowHost()
      try {
        const before = styleElements(document).length
        const { unmount } = await render(
          <CSPProvider disableStyleElements>
            <Page />
          </CSPProvider>,
          { container: shadow.container },
        )
        await laidOut()

        expect(shadow.find('header')).toHaveAttribute('data-slot', 'header')
        expect(styleElements(shadow.shadowRoot)).toHaveLength(0)
        expect(styleElements(document)).toHaveLength(before)
        unmount()
      } finally {
        shadow.remove()
      }
    })
  })

  describe('server rendering and hydration', () => {
    it('renders the policies only: nothing measured, nothing hidden, no variables', async () => {
      const { container } = await renderToString(<Page />)

      for (const [id, policy] of [
        ['utility', 'static'],
        ['main', 'sticky'],
        ['departments', 'hide'],
      ]) {
        const row = container.querySelector(`[data-testid="${id}"]`) as HTMLElement
        expect(row).toHaveAttribute('data-scroll-policy', policy)
        for (const name of SERVER_ABSENT) {
          expect(row).not.toHaveAttribute(name)
        }
        expect(row.getAttribute('style') ?? '').not.toContain('--header')
      }
      const header = container.querySelector('[data-testid="header"]') as HTMLElement
      expect(header).not.toHaveAttribute('data-stuck')
      expect(header.getAttribute('style') ?? '').not.toContain('--')
    })

    it('hydrates with no warning and no layout shift, and then measures', async () => {
      const onStuckChange = vi.fn()
      const onHiddenChange = vi.fn()
      const { container, hydrate } = await renderToString(
        <Page headerProps={{ onStuckChange }} departmentsProps={{ onHiddenChange }} />,
      )
      const find = (id: string) => container.querySelector(`[data-testid="${id}"]`) as HTMLElement
      const places = () =>
        ['header', 'utility', 'main', 'departments', 'row-0'].map((id) => {
          const rect = find(id).getBoundingClientRect()
          return [rect.top, rect.height]
        })
      const before = places()

      await expect(async () => {
        await expect(async () => {
          await act(async () => {
            await hydrate()
          })
          await laidOut()
          await realWait(20)
        }).not.toErrorDev()
      }).not.toWarnDev()

      expect(places()).toEqual(before)
      expect(variable(find('header'), '--header-static-height')).toBe(isJSDOM ? '0px' : '30px')
      expect(onStuckChange).not.toHaveBeenCalled()
      expect(onHiddenChange).not.toHaveBeenCalled()
    })
  })

  describe('warnings', () => {
    const settled = async () => {
      await laidOut()
      await realWait(20)
    }

    it('says nothing for a header that works', async () => {
      await expect(async () => {
        await expect(async () => {
          await render(<Page />)
          await settled()
        }).not.toErrorDev()
      }).not.toWarnDev()
    })

    it('warns about a static Row after one that stays', async () => {
      await expect(async () => {
        await render(<Rows specs={[{ policy: 'sticky' }, { policy: 'static' }]} />)
        await settled()
      }).toWarnDev('follows a Row that stays')
    })

    it('warns inside main', async () => {
      await expect(async () => {
        await render(
          <main>
            <Header.Root>
              <Header.Row>Shop</Header.Row>
            </Header.Root>
          </main>,
        )
        await settled()
      }).toWarnDev('is not the banner of the page')
    })

    it('warns about a second banner', async () => {
      await expect(async () => {
        await render(
          <div>
            <Header.Root>
              <Header.Row>Shop</Header.Row>
            </Header.Root>
            <Header.Root>
              <Header.Row>Docs</Header.Row>
            </Header.Root>
          </div>,
        )
        await settled()
      }).toWarnDev('second banner')
    })

    it('reports a Row outside a Root', async () => {
      await expect(async () => {
        await render(<Header.Row>Shop</Header.Row>)
        await settled()
      }).toErrorDev('outside a Root')
    })

    it.skipIf(isJSDOM)('warns about a static Row under a fixed Root', async () => {
      await expect(async () => {
        await render(
          <Rows
            specs={[{ policy: 'static' }, { policy: 'sticky' }]}
            headerProps={{ 'data-position': 'fixed' }}
          />,
        )
        await settled()
      }).toWarnDev('which never scrolls')
    })
  })

  describe.skipIf(isJSDOM)('each policy, alone and in two Row orders', () => {
    /** `edge`: the px the header still covers 500px down; `tops`: the Rows there. */
    const orders: { specs: RowSpec['policy'][]; edge: number; hidden: boolean[] }[] = [
      { specs: ['sticky'], edge: 40, hidden: [false] },
      { specs: ['static'], edge: 0, hidden: [false] },
      { specs: ['hide'], edge: 0, hidden: [true] },
      { specs: ['compact'], edge: 50, hidden: [false] },
      { specs: ['sticky', 'sticky'], edge: 80, hidden: [false, false] },
      { specs: ['static', 'sticky'], edge: 40, hidden: [false, false] },
      { specs: ['sticky', 'hide'], edge: 40, hidden: [false, true] },
      { specs: ['hide', 'sticky'], edge: 40, hidden: [true, false] },
      { specs: ['hide', 'hide'], edge: 0, hidden: [true, true] },
      { specs: ['static', 'hide'], edge: 0, hidden: [false, true] },
      { specs: ['static', 'compact'], edge: 50, hidden: [false, false] },
      { specs: ['compact', 'sticky'], edge: 90, hidden: [false, false] },
      { specs: ['compact', 'hide'], edge: 50, hidden: [false, true] },
    ]

    it.each(orders.map((order) => ({ ...order, name: order.specs.join(' then ') })))(
      '$name covers $edge px down the page and all of its Rows at the top',
      async ({ specs, edge, hidden }: (typeof orders)[number]) => {
        const ids = specs.map((_, index) => ['row-a', 'row-b', 'row-c'][index])
        const full = specs.reduce((sum, policy) => sum + (policy === 'compact' ? 80 : 40), 0)
        await render(<Rows specs={specs.map((policy) => ({ policy }))} />)
        await laidOut()
        expect(covering(ids)).toBe(full)

        await scrollPage(500)

        expect(covering(ids)).toBe(edge)
        expect(ids.map(isHidden)).toEqual(hidden)
        // Under the header the page is what a pointer meets.
        expect(root().contains(hit(edge + 5))).toBe(false)
        if (edge > 0) {
          expect(root().contains(hit(edge - 5))).toBe(true)
        }

        await scrollPage(0)

        expect(covering(ids)).toBe(full)
        expect(ids.map(isHidden)).toEqual(ids.map(() => false))
        expect(ids.map(shiftOf)).toEqual(ids.map(() => ''))
      },
    )
  })

  describe.skipIf(isJSDOM)('static Rows', () => {
    it('lets the static Row leave with the page and pins the next one', async () => {
      const onStuckChange = vi.fn()
      await render(<Page headerProps={{ onStuckChange }} />)
      await laidOut()
      expect(read('--header-static-height', root())).toBe('30px')

      await scrollPage(20)
      expect([topOf('utility'), topOf('main')]).toEqual([-20, 10])
      expect(root()).not.toHaveAttribute('data-stuck')

      await scrollPage(100)
      expect([topOf('utility'), topOf('main')]).toEqual([-30, 0])
      expect(root()).toHaveAttribute('data-stuck')
      expect(changes(onStuckChange)).toEqual([[true, 'scroll']])
      expect(onStuckChange.mock.lastCall![1].trigger).toBe(root())
      expect(read('--sticky-offset-top')).toBe('100px')

      await scrollPage(0)
      expect(changes(onStuckChange)).toEqual([
        [true, 'scroll'],
        [false, 'scroll'],
      ])
    })

    it('stacks below an earlier sticky layer of the app’s own', async () => {
      await render(
        <div>
          <Sticky data-testid="above" data-banner="">
            Announcement
          </Sticky>
          <Header.Root data-testid="header">
            <Header.Row data-testid="main" data-height="60">
              Shop
            </Header.Row>
          </Header.Root>
          <Content />
        </div>,
      )
      await scrollPage(300)

      expect(read('--sticky-offset', root())).toBe('40px')
      expect(topOf('main')).toBe(40)
      expect(read('--sticky-offset-top')).toBe('100px')
    })
  })

  describe.skipIf(isJSDOM)('hide Rows', () => {
    it('slides the hide Row under the sticky one on the way down and back on the way up', async () => {
      const onHiddenChange = vi.fn()
      await render(<Page departmentsProps={{ onHiddenChange }} />)
      await scrollPage(100)
      expect(isHidden('departments')).toBe(false)

      await scrollPage(500)

      expect(isHidden('departments')).toBe(true)
      expect(byTestId('departments')).toHaveAttribute('data-shifted')
      expect(shiftOf('departments')).toBe('40px')
      expect([topOf('departments'), bottomOf('departments')]).toEqual([20, 60])
      expect(byTestId('main').contains(hit(40))).toBe(true)
      expect(root().contains(hit(80))).toBe(false)
      expect(isHidden('main')).toBe(false)
      expect(byTestId('main')).not.toHaveAttribute('data-shifted')
      expect(changes(onHiddenChange)).toEqual([[true, 'scroll']])
      expect(read('--sticky-offset-top')).toBe('60px')
      expect(read('--sticky-scroll-padding-top')).toBe('100px')

      await scrollPage(480)

      expect(isHidden('departments')).toBe(false)
      expect(shiftOf('departments')).toBe('')
      expect(topOf('departments')).toBe(60)
      expect(changes(onHiddenChange)).toEqual([
        [true, 'scroll'],
        [false, 'scroll'],
      ])
      expect(read('--sticky-offset-top')).toBe('100px')
    })

    it('leaves the hidden Row and its control exposed and focusable', async () => {
      await render(<Page />)
      await scrollPage(500)
      const row = byTestId('departments')
      expect(isHidden('departments')).toBe(true)

      for (const element of [row, byTestId('deals')]) {
        for (const name of ['inert', 'hidden', 'aria-hidden', 'tabindex']) {
          expect(element).not.toHaveAttribute(name)
        }
        expect(getComputedStyle(element).visibility).toBe('visible')
      }
    })

    it('lets a press in the strip a hidden Row left reach the page', async () => {
      const onClick = vi.fn()
      await render(<Page />)
      await scrollPage(500)
      expect(isHidden('departments')).toBe(true)
      const under = hit(80) as HTMLElement
      under.addEventListener('click', onClick)

      await press(under)

      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('stays hidden at the end of the page, with no loop', async () => {
      const onHiddenChange = vi.fn()
      await render(<Page departmentsProps={{ onHiddenChange }} />)
      await laidOut()
      const height = document.documentElement.scrollHeight

      await scrollPage(maxScroll())
      await realWait(200)

      expect(window.scrollY).toBeCloseTo(maxScroll(), 0)
      expect(isHidden('departments')).toBe(true)
      expect(document.documentElement.scrollHeight).toBe(height)
      expect(changes(onHiddenChange)).toEqual([[true, 'scroll']])
    })

    it('shows at once for focus in any Row, keeps them shown, and needs new travel after', async () => {
      const onHiddenChange = vi.fn()
      await render(<Page departmentsProps={{ onHiddenChange }} />)
      await scrollPage(500)
      expect(isHidden('departments')).toBe(true)

      await focusInPlace(byTestId('search'))

      expect(isHidden('departments')).toBe(false)
      expect(window.scrollY).toBe(500)
      expect(onHiddenChange.mock.lastCall![1].reason).toBe('focus-in')

      await scrollPage(900)
      expect(isHidden('departments')).toBe(false)

      await blur()
      await scrollPage(960)
      expect(isHidden('departments')).toBe(false)
      await scrollPage(1200)
      expect(isHidden('departments')).toBe(true)
    })

    it('keeps a pressed control under the pointer until the click', async () => {
      const onClick = vi.fn()
      await render(
        <Rows
          specs={[
            { policy: 'hide' },
            {
              policy: 'sticky',
              children: (
                <button type="button" data-testid="buy" onClick={onClick}>
                  Buy
                </button>
              ),
            },
          ]}
        />,
      )
      await scrollPage(500)
      expect(isHidden('row-a')).toBe(true)
      expect(topOf('row-b')).toBe(0)

      await press(byTestId('buy'))

      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it.skipIf(!platform.engine.blink)(
      'keeps a tapped control under the touch until the click',
      async () => {
        const onClick = vi.fn()
        await render(
          <Rows
            specs={[
              { policy: 'hide' },
              {
                policy: 'sticky',
                children: (
                  <button type="button" data-testid="buy" onClick={onClick}>
                    Buy
                  </button>
                ),
              },
            ]}
          />,
        )
        await scrollPage(500)
        expect(isHidden('row-a')).toBe(true)
        expect(topOf('row-b')).toBe(0)

        await tap(byTestId('buy'))

        expect(onClick).toHaveBeenCalledTimes(1)
        await waitFor(() => {
          expect(isHidden('row-a')).toBe(false)
        })
      },
    )

    it.each([
      { name: 'hashchange', jump: () => window.location.assign('#header-target') },
      {
        name: 'another link becoming the current page',
        jump: () => byTestId('jump').setAttribute('aria-current', 'page'),
      },
    ])(
      'shows for $name, through the scroll that follows',
      async ({ jump }: { jump: () => void }) => {
        await render(<Page />)
        await scrollPage(500)
        expect(isHidden('departments')).toBe(true)

        await run(jump)
        expect(isHidden('departments')).toBe(false)
        await scrollPage(1000)
        expect(isHidden('departments')).toBe(false)

        await realWait(250)
        await scrollPage(1600)
        expect(isHidden('departments')).toBe(true)
      },
    )

    it('lands a jump from a link in the header below the whole header, shown', async () => {
      await render(<Page />)
      await scrollPage(500)
      expect(isHidden('departments')).toBe(true)

      await press(byTestId('jump'))
      await waitFor(() => {
        expect(window.location.hash).toBe('#header-target')
      })
      await laidOut()

      expect(topOf('target')).toBe(100)
      expect(isHidden('departments')).toBe(false)
    })

    it('comes back when its policy changes, and leaves no shift behind', async () => {
      const { setProps } = await render(<Page />)
      await scrollPage(500)
      expect(isHidden('departments')).toBe(true)

      await setProps({ departmentsProps: { scrollPolicy: 'sticky' } })
      await laidOut()

      expect(isHidden('departments')).toBe(false)
      expect(shiftOf('departments')).toBe('')
    })

    it('lets go of the space of a Row that is removed', async () => {
      const { setProps } = await render(<Page />)
      await laidOut()
      expect(read('--sticky-scroll-padding-top')).toBe('100px')

      await setProps({ departments: false })
      await laidOut()

      expect(read('--sticky-scroll-padding-top')).toBe('60px')
      await scrollPage(500)
      expect(read('--sticky-offset-top')).toBe('60px')
    })

    it('lets go of the height of a compact Row removed while compact', async () => {
      const departmentsProps = { scrollPolicy: 'compact', 'data-height': '80' }
      const { setProps } = await render(<Page departmentsProps={departmentsProps} />)
      await scrollPage(500)
      expect(isCompact('departments')).toBe(true)
      expect(variable(root(), '--header-expanded-height')).toBe('170px')

      await setProps({ departments: false })
      await laidOut()

      expect(read('--sticky-scroll-padding-top')).toBe('60px')
      expect(variable(root(), '--header-expanded-height')).toBe('')
    })

    it('follows an element scroller, and writes on it, not on the page', async () => {
      await render(<Page inScroller />)
      await laidOut()
      const scroller = byTestId('scroller')

      await scrollElement(scroller, 500)

      expect(isHidden('departments')).toBe(true)
      expect(read('--sticky-offset-top', scroller)).toBe('60px')
      expect(read('--sticky-offset-top')).toBe('')
      expect(topOf('main')).toBe(Math.round(scroller.getBoundingClientRect().top))

      await scrollElement(scroller, 480)
      expect(isHidden('departments')).toBe(false)
    })

    it('traps no fixed element in a Row that is not moved', async () => {
      await render(
        <Rows
          specs={[
            {
              policy: 'sticky',
              children: (
                <div data-testid="fixed" style={{ position: 'fixed', bottom: '0px', left: '0px' }}>
                  Fixed
                </div>
              ),
            },
            { policy: 'hide' },
          ]}
        />,
      )
      await scrollPage(500)
      expect(isHidden('row-b')).toBe(true)

      expect(bottomOf('fixed')).toBe(window.innerHeight)
    })

    it('sets no state under a Root that its CSS does not pin', async () => {
      await render(
        <Rows
          specs={[{ policy: 'static' }, { policy: 'compact' }, { policy: 'hide' }]}
          headerProps={{ 'data-position': 'static' }}
        />,
      )
      await scrollPage(500)

      expect(root()).not.toHaveAttribute('data-stuck')
      for (const id of ['row-a', 'row-b', 'row-c']) {
        for (const name of ['data-hidden', 'data-shifted', 'data-compact']) {
          expect(byTestId(id)).not.toHaveAttribute(name)
        }
      }
    })
  })

  describe.skipIf(isJSDOM)('Tab into hidden Rows', () => {
    const specs: RowSpec[] = [{ policy: 'hide' }, { policy: 'sticky' }, { policy: 'hide' }]

    it.each([
      { name: 'Tab into the first Row', from: 'first', key: '{Tab}', to: 'row-a-button' },
      {
        name: 'Shift+Tab into the last Row',
        from: 'row-0',
        key: '{Shift>}{Tab}{/Shift}',
        to: 'row-c-button',
      },
    ])(
      '$name shows the Rows without moving the page or obscuring the control',
      async ({ from, key, to }: { from: string; key: string; to: string }) => {
        const userEvent = await browser()
        await render(<Rows specs={specs} headerProps={{ 'data-animated': '' }} />)
        await focusInPlace(byTestId(from))
        await scrollPage(500)
        // Focus is in the page, so the header hid.
        expect([isHidden('row-a'), isHidden('row-c')]).toEqual([true, true])

        await real(() => userEvent.keyboard(key))

        const target = byTestId(to)
        expect(document.activeElement).toBe(target)
        expect([isHidden('row-a'), isHidden('row-c')]).toEqual([false, false])
        expect(window.scrollY).toBe(500)
        await waitFor(() => {
          const rect = target.getBoundingClientRect()
          expect(document.elementFromPoint(rect.left + 2, rect.top + rect.height / 2)).toBe(target)
        })
      },
    )

    it.each([
      { name: 'Shift+Tab', key: '{Shift>}{Tab}{/Shift}', from: 'jump' },
      { name: 'Tab', key: '{Tab}', from: 'before' },
    ])(
      '$name into a static Row that has left brings it back without moving the page',
      async ({ key, from }: { key: string; from: string }) => {
        const userEvent = await browser()
        await render(
          <div>
            <button type="button" data-aside="" data-testid="before">
              Before
            </button>
            <Page />
          </div>,
        )
        await focusInPlace(byTestId(from))
        await scrollPage(500)
        expect(bottomOf('utility')).toBe(0)

        await real(() => userEvent.keyboard(key))

        const target = byTestId('language')
        expect(document.activeElement).toBe(target)
        expect(window.scrollY).toBe(500)
        expect([topOf('utility'), topOf('main')]).toEqual([0, 30])
        const rect = target.getBoundingClientRect()
        expect(document.elementFromPoint(rect.left + 2, rect.top + rect.height / 2)).toBe(target)

        await scrollPage(700)
        expect(topOf('utility')).toBe(0)

        await real(() => userEvent.keyboard('{Tab}'))
        await waitFor(() => {
          expect(bottomOf('utility')).toBe(0)
        })
        expect(document.activeElement).toBe(byTestId('jump'))
        expect(window.scrollY).toBe(700)
      },
    )

    it('keeps the static Row through a press on another Row, for its click', async () => {
      const onClick = vi.fn()
      await render(
        <Page
          extra={
            <button type="button" data-testid="buy" onClick={onClick}>
              Buy
            </button>
          }
        />,
      )
      await scrollPage(500)
      await focusInPlace(byTestId('language'))
      expect(topOf('utility')).toBe(0)

      await press(byTestId('buy'))

      expect(onClick).toHaveBeenCalledTimes(1)
      await waitFor(() => {
        expect(bottomOf('utility')).toBe(0)
      })
    })

    it.skipIf(!platform.engine.blink)(
      'keeps the static Row through a tap on another Row, for its click',
      async () => {
        const onClick = vi.fn()
        await render(
          <Page
            extra={
              <button type="button" data-testid="buy" onClick={onClick}>
                Buy
              </button>
            }
          />,
        )
        await scrollPage(500)
        await focusInPlace(byTestId('language'))
        expect(topOf('utility')).toBe(0)

        await tap(byTestId('buy'))

        expect(onClick).toHaveBeenCalledTimes(1)
        await waitFor(() => {
          expect(bottomOf('utility')).toBe(0)
        })
      },
    )

    it('lands focus on a control of the page below the header', async () => {
      await render(<Page />)
      await scrollPage(500)
      const control = byTestId('row-5')

      await focusNow(control)

      // Firefox leaves a control it shows a part of: there only not hidden whole (WCAG 2.4.11).
      const rect = control.getBoundingClientRect()
      const isFirefox = navigator.userAgent.includes('Firefox')
      expect(isFirefox ? rect.bottom : rect.top).toBeGreaterThan(99)
    })

    it('leaves the scroll padding to the app with scrollPadding={false}', async () => {
      const { setProps } = await render(<Page headerProps={{ scrollPadding: false }} />)
      await laidOut()
      expect(html().style.scrollPaddingTop).toBe('')

      await setProps({ headerProps: { scrollPadding: true } })
      await laidOut()

      expect(getComputedStyle(html()).scrollPaddingTop).toBe('100px')
    })
  })

  describe.skipIf(isJSDOM)('compact Rows', () => {
    const specs = (onCompactChange?: (...args: any[]) => void): RowSpec[] => [
      { policy: 'compact', props: { onCompactChange } },
      { policy: 'sticky' },
    ]

    it('compacts past its height and expands only where the header pins', async () => {
      const onCompactChange = vi.fn()
      await render(<Rows specs={specs(onCompactChange)} />)
      await scrollPage(80)
      expect(isCompact('row-a')).toBe(false)

      await scrollPage(90)
      expect(isCompact('row-a')).toBe(true)
      expect([bottomOf('row-a'), topOf('row-b')]).toEqual([50, 50])
      expect(changes(onCompactChange)).toEqual([[true, 'scroll']])

      await scrollPage(40)
      expect(isCompact('row-a')).toBe(true)

      await scrollPage(0)
      expect(isCompact('row-a')).toBe(false)
      expect(changes(onCompactChange)).toEqual([
        [true, 'scroll'],
        [false, 'scroll'],
      ])
    })

    it.each([
      { name: 'at once', animated: false },
      { name: 'by a transition', animated: true },
    ])(
      'keeps the page where it is while the Row changes height $name',
      async ({ animated }: { animated: boolean }) => {
        await render(<Rows specs={specs()} headerProps={animated ? { 'data-animated': '' } : {}} />)
        await laidOut()
        const next = byTestId('row-0')
        next.parentElement!.style.marginTop = '30px'
        const place = () => Math.round(next.getBoundingClientRect().top + window.scrollY)
        const before = [document.documentElement.scrollHeight, place()]
        const seen: number[][] = []
        const sample = async () => {
          for (let frame = 0; frame < 30; frame += 1) {
            await frames(1)
            seen.push([document.documentElement.scrollHeight, place()])
          }
        }

        await scrollPage(90)
        await sample()
        expect(isCompact('row-a')).toBe(true)
        expect(byTestId('row-a').getBoundingClientRect().height).toBeCloseTo(50, 0)
        expect(window.scrollY).toBe(90)

        await scrollPage(0)
        await sample()
        expect(byTestId('row-a').getBoundingClientRect().height).toBeCloseTo(80, 0)

        for (const each of seen) {
          expect(each).toEqual(before)
        }
      },
    )

    it('does not loop on a page barely taller than the window', async () => {
      const onCompactChange = vi.fn()
      await render(<Rows specs={specs(onCompactChange)} before={0} after={0} />)
      await laidOut()
      const filler = document.createElement('div')
      byTestId('target').after(filler)
      filler.style.height = `${window.innerHeight - 60}px`
      await laidOut()
      const end = maxScroll()
      expect(end).toBeGreaterThan(80)
      expect(end).toBeLessThan(160)

      await scrollPage(end)
      await realWait(200)

      expect(window.scrollY).toBeCloseTo(end, 0)
      expect(maxScroll()).toBe(end)
      expect(changes(onCompactChange)).toEqual([[true, 'scroll']])
      filler.remove()
    })
  })

  describe.skipIf(isJSDOM)('focus and popups hold the header', () => {
    /** Focus and the popup are gone, and new travel hides: the header was only held. */
    async function hidesAfterwards() {
      await scrollPage(800)
      expect(isHidden('departments')).toBe(true)
    }

    async function held(popup: () => HTMLElement) {
      await waitFor(() => {
        expect(popup()).toBeVisible()
      })
      await laidOut()
      expect(root().contains(popup())).toBe(false)
      await waitFor(() => {
        expect(popup().contains(document.activeElement)).toBe(true)
      })

      await scrollPage(500)

      expect(isHidden('departments')).toBe(false)
    }

    const withMain = (extra: React.ReactNode) => <Page extra={extra} />

    const menu = (open?: boolean) => (
      <Menu.Root modal={false} open={open}>
        <Menu.Trigger data-testid="trigger">Account</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="popup">
              <Menu.Item>Orders</Menu.Item>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger data-testid="submenu-trigger">Language</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup data-testid="submenu">
                      <Menu.Item>English</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    )

    it('stays while a portaled Menu is open', async () => {
      const userEvent = await browser()
      await render(withMain(menu()))
      await press(byTestId('trigger'))
      await held(() => byTestId('popup'))

      await real(() => userEvent.keyboard('{Escape}'))
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).toBe(null)
      })
      await blur()
      await hidesAfterwards()
    })

    it('stays while a submenu of a portaled Menu has focus', async () => {
      const userEvent = await browser()
      await render(withMain(menu()))
      await press(byTestId('trigger'))
      await waitFor(() => {
        expect(screen.getByTestId('popup')).toBeVisible()
      })
      await focusInPlace(byTestId('submenu-trigger'))
      await real(() => userEvent.keyboard('{ArrowRight}'))

      await held(() => byTestId('submenu'))
    })

    it('keeps a static Row in view while a Menu opened from it is open', async () => {
      const userEvent = await browser()
      await render(<Page utilityExtra={menu()} />)
      await scrollPage(500)
      await focusInPlace(byTestId('trigger'))
      await real(() => userEvent.keyboard('{Enter}'))
      await waitFor(() => {
        expect(screen.getByTestId('popup')).toBeVisible()
      })
      await waitFor(() => {
        expect(byTestId('popup').contains(document.activeElement)).toBe(true)
      })
      await laidOut()

      expect(topOf('utility')).toBe(0)

      await scrollPage(600)
      expect(topOf('utility')).toBe(0)
    })

    it('stays while a Popover is open', async () => {
      await render(
        withMain(
          <Popover.Root>
            <Popover.Trigger data-testid="trigger">Cart</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="popup">
                  <input aria-label="Coupon" />
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>,
        ),
      )
      await press(byTestId('trigger'))

      await held(() => byTestId('popup'))
    })

    it('stays while a NavigationMenu is open', async () => {
      await render(
        withMain(
          <NavigationMenu.Root>
            <NavigationMenu.List>
              <NavigationMenu.Item>
                <NavigationMenu.Trigger data-testid="trigger">Shop</NavigationMenu.Trigger>
                <NavigationMenu.Content>
                  <a href="#header-target" data-testid="link">
                    Shoes
                  </a>
                </NavigationMenu.Content>
              </NavigationMenu.Item>
            </NavigationMenu.List>
            <NavigationMenu.Portal>
              <NavigationMenu.Positioner>
                <NavigationMenu.Popup data-testid="popup">
                  <NavigationMenu.Viewport />
                </NavigationMenu.Popup>
              </NavigationMenu.Positioner>
            </NavigationMenu.Portal>
          </NavigationMenu.Root>,
        ),
      )
      await press(byTestId('trigger'))
      await waitFor(() => {
        expect(screen.getByTestId('link')).toBeVisible()
      })
      await focusInPlace(byTestId('link'))

      await held(() => byTestId('popup'))
    })

    it('stays while a Combobox with its Input in the popup is open', async () => {
      await render(
        withMain(
          <Combobox.Root>
            <Combobox.Trigger data-testid="trigger">Country</Combobox.Trigger>
            <Combobox.Portal>
              <Combobox.Positioner>
                <Combobox.Popup data-testid="popup">
                  <Combobox.Input aria-label="Search countries" />
                  <Combobox.List>
                    <Combobox.Item value="tr">Turkey</Combobox.Item>
                  </Combobox.List>
                </Combobox.Popup>
              </Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>,
        ),
      )
      await press(byTestId('trigger'))

      await held(() => byTestId('popup'))
    })

    it('stays while a Drawer opened from the header is open', async () => {
      await render(
        withMain(
          <Drawer.Root modal={false}>
            <Drawer.Trigger data-testid="trigger">Menu</Drawer.Trigger>
            <Drawer.Portal>
              <Drawer.Viewport>
                <Drawer.Popup data-testid="popup">
                  <a href="#header-target">Shoes</a>
                </Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>,
        ),
      )
      await press(byTestId('trigger'))

      await held(() => byTestId('popup'))
    })

    it('stays shown while a modal Drawer opens and closes over a scrolled page', async () => {
      const userEvent = await browser()
      await render(
        withMain(
          <Drawer.Root>
            <Drawer.Trigger data-testid="trigger">Menu</Drawer.Trigger>
            <Drawer.Portal>
              <Drawer.Viewport>
                <Drawer.Popup data-testid="popup">
                  <Drawer.Close>Close</Drawer.Close>
                </Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>,
        ),
      )
      await scrollPage(500)
      await focusInPlace(byTestId('trigger'))
      await real(() => userEvent.keyboard('{Enter}'))
      await waitFor(() => {
        expect(screen.getByTestId('popup')).toBeVisible()
      })
      await real(() => userEvent.keyboard('{Escape}'))
      await waitFor(() => {
        expect(screen.queryByTestId('popup')).toBe(null)
      })
      await laidOut()

      expect(window.scrollY).toBe(500)
      expect(isHidden('departments')).toBe(false)
    })

    it('stays while a native popover in the header is open, with focus elsewhere', async () => {
      await render(withMain(<div data-testid="popover">Offer</div>))
      const popover = byTestId('popover')
      popover.setAttribute('popover', 'manual')
      await run(() => popover.showPopover())
      expect(root().contains(document.activeElement)).toBe(false)

      await scrollPage(500)
      expect(isHidden('departments')).toBe(false)

      await run(() => popover.hidePopover())
      await hidesAfterwards()
    })

    const sidebar = (drawerQuery: string | null) => (
      <Sidebar.Root drawerQuery={drawerQuery}>
        <Sidebar.Panel data-testid="popup">
          <Sidebar.Close>Close</Sidebar.Close>
          <a href="#header-target">Shoes</a>
        </Sidebar.Panel>
        <Page extra={<Sidebar.Trigger data-testid="trigger">Menu</Sidebar.Trigger>} />
      </Sidebar.Root>
    )

    it('does not stay for the expanded trigger of a desktop Sidebar', async () => {
      await render(sidebar(null))
      await laidOut()
      expect(byTestId('trigger')).toHaveAttribute('aria-expanded', 'true')

      await scrollPage(500)

      expect(isHidden('departments')).toBe(true)
    })

    it('stays while the drawer of a Sidebar is open, with focus elsewhere', async () => {
      await render(sidebar('(min-width: 0px)'))
      await laidOut()
      await press(byTestId('trigger'))
      await waitFor(() => {
        expect(screen.getByTestId('popup')).toBeVisible()
      })
      await blur()

      await scrollPage(500)

      expect(isHidden('departments')).toBe(false)
    })
  })

  describe('unmount', () => {
    it('takes back what it wrote on the page', async () => {
      const { unmount } = await render(<Page />)
      await laidOut()
      expect(html()).toHaveAttribute('data-sticky-scroller')

      unmount()
      await laidOut()

      expect(html()).not.toHaveAttribute('data-sticky-scroller')
      expect(html().style.scrollPaddingTop).toBe('')
      expect(read('--sticky-offset-top')).toBe('')
      expect(read('--sticky-scroll-padding-top')).toBe('')
    })
  })
})
