import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import { CSPProvider } from '@base-ui/react/csp-provider'
import * as VirtualizerModule from '@base-ui/react/virtualizer'
import {
  BackToTop,
  Column,
  Entering,
  Growing,
  Nested,
  Page,
  Reveal,
  ROW,
  SCROLLER,
  Section,
  Sticky,
  TOP,
  WithPopover,
  banner,
  bar,
  byTestId,
  covered,
  createShadowHost,
  focusNow,
  frames,
  header,
  hiddenMarks,
  html,
  laidOut,
  padding,
  press,
  realWait,
  rows,
  scrollElement,
  scrollPage,
  scroller,
  settle,
  styleElements,
  useStickyLayout,
  variable,
} from './fixtures'

const Virtualizer = (VirtualizerModule as Record<string, any>).Virtualizer

const SERVER_ABSENT = ['data-stuck', 'data-hidden', 'data-overflowing', 'inert']

const buy = () => byTestId('buy')

/** The page position at which the buy button's bottom meets the header's. */
const passedAt = () => buy().getBoundingClientRect().bottom + window.scrollY - 60

/** Where an element starts in its scroll container's scrollport. */
const offsetIn = (element: Element, container?: Element) =>
  element.getBoundingClientRect().top - (container?.getBoundingClientRect().top ?? 0)

// Firefox does not scroll to a focused element it shows a part of: there only not hidden whole (WCAG 2.4.11).
function expectUncovered(element: Element, top: number, bottom: number) {
  const rect = element.getBoundingClientRect()
  const isFirefox = navigator.userAgent.includes('Firefox')
  expect(isFirefox ? rect.bottom : rect.top).toBeGreaterThan(top - 1)
  expect(isFirefox ? rect.top : rect.bottom).toBeLessThan(bottom + 1)
}

const changes = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map(([value, details]) => [value, details.reason])

const browser = async () => (await import('vitest/browser')).userEvent

/** A real pointer or key, in `act` for the adapter to render what it changes. */
const real = (input: () => Promise<unknown>) =>
  act(async () => {
    await input()
  })

describe('<Sticky />', () => {
  const { render, renderToString } = createRenderer()
  useStickyLayout()

  describe('markup', () => {
    it('renders a div with data-slot and data-side top, and none of the measured attributes', async () => {
      await render(<Sticky data-testid="layer">Text</Sticky>)
      await laidOut()

      const element = byTestId('layer')
      expect(element).toHaveAttribute('data-slot', 'sticky')
      expect(element).toHaveAttribute('data-side', 'top')
      expect(element).toHaveTextContent('Text')
      for (const name of [...SERVER_ABSENT, 'role', 'tabindex']) {
        expect(element).not.toHaveAttribute(name)
      }
    })

    it('renders another element through render and keeps the app props', async () => {
      await render(
        <Sticky data-testid="layer" className="bar" side="bottom" render={<nav aria-label="Toc" />}>
          Text
        </Sticky>,
      )

      const element = byTestId('layer')
      expect(element.tagName).toBe('NAV')
      expect(element).toHaveClass('bar')
      expect(element).toHaveAttribute('aria-label', 'Toc')
      expect(element).toHaveAttribute('data-side', 'bottom')
      expect(element).toHaveAttribute('data-slot', 'sticky')
    })

    it('follows a change of side', async () => {
      const { setProps } = await render(<Page headerProps={{ side: 'top' }} />)
      expect(header()).toHaveAttribute('data-side', 'top')

      await setProps({ headerProps: { side: 'bottom' } })

      expect(header()).toHaveAttribute('data-side', 'bottom')
    })

    it('hands className its state', async () => {
      const className = vi.fn(
        (state: { side: string; stuck: boolean; hidden: boolean; overflowing: boolean }) =>
          `side-${state.side} stuck-${state.stuck} hidden-${state.hidden} over-${state.overflowing}`,
      )
      await render(
        <Sticky data-testid="layer" side="bottom" className={className}>
          Text
        </Sticky>,
      )
      await laidOut()

      expect(byTestId('layer')).toHaveClass(
        'side-bottom',
        'stuck-false',
        'hidden-false',
        'over-false',
      )
    })
  })

  describe('style element', () => {
    it('puts its style rule in the page', async () => {
      await render(<Sticky>Text</Sticky>)
      await laidOut()

      expect(styleElements().length).toBeGreaterThan(0)
    })

    // A fresh shadow root each: a renderer may keep the one style element of a document.
    it('gives the style element the CSP nonce', async () => {
      const shadow = createShadowHost()
      try {
        const { unmount } = await render(
          <CSPProvider nonce="sticky-nonce">
            <Sticky>Text</Sticky>
          </CSPProvider>,
          { container: shadow.container },
        )
        await laidOut()

        const styles = styleElements(shadow.shadowRoot)
        expect(styles.length).toBeGreaterThan(0)
        for (const style of styles) {
          expect(style.nonce || style.getAttribute('nonce')).toBe('sticky-nonce')
        }
        unmount()
      } finally {
        shadow.remove()
      }
    })

    it('renders no style element when the CSP provider turns them off', async () => {
      const shadow = createShadowHost()
      try {
        const before = styleElements().length
        const { unmount } = await render(
          <CSPProvider disableStyleElements>
            <Sticky data-testid="layer">Text</Sticky>
          </CSPProvider>,
          { container: shadow.container },
        )
        await laidOut()

        expect(shadow.find('layer')).toHaveAttribute('data-side', 'top')
        expect(styleElements(shadow.shadowRoot)).toHaveLength(0)
        expect(styleElements()).toHaveLength(before)
        unmount()
      } finally {
        shadow.remove()
      }
    })

    it('puts the style rule in the shadow root of the element', async () => {
      const shadow = createShadowHost()
      try {
        const { unmount } = await render(<Sticky data-testid="layer">Text</Sticky>, {
          container: shadow.container,
        })
        await laidOut()

        expect(styleElements(shadow.shadowRoot).length).toBeGreaterThan(0)
        unmount()
      } finally {
        shadow.remove()
      }
    })
  })

  describe('server rendering and hydration', () => {
    it('renders data-side only: nothing measured, nothing hidden, no variables', async () => {
      const { container } = await renderToString(<Page bar />)

      for (const id of ['layer-banner', 'layer-header', 'layer-bar']) {
        const element = container.querySelector(`[data-testid="${id}"]`) as HTMLElement
        expect(element).toHaveAttribute('data-side', id === 'layer-bar' ? 'bottom' : 'top')
        for (const name of SERVER_ABSENT) {
          expect(element).not.toHaveAttribute(name)
        }
        expect(element.getAttribute('style') ?? '').not.toContain('--sticky')
      }
    })

    it.each([
      { name: 'null', revealTarget: null },
      { name: 'a function', revealTarget: () => null },
    ])(
      'renders hidden and inert with $name as revealTarget',
      async ({ revealTarget }: { revealTarget: null | (() => null) }) => {
        const { container } = await renderToString(
          <Sticky data-testid="layer" revealTarget={revealTarget}>
            Text
          </Sticky>,
        )

        const element = container.querySelector('[data-testid="layer"]') as HTMLElement
        expect(hiddenMarks(element)).toEqual([true, true])
        expect(element.getAttribute('style') ?? '').not.toContain('--sticky')
      },
    )

    it('asks a revealTarget function for nothing on the server', async () => {
      const revealTarget = vi.fn(() => null)

      await renderToString(<Sticky revealTarget={revealTarget}>Text</Sticky>)

      expect(revealTarget).not.toHaveBeenCalled()
    })

    it('hydrates without a mismatch and then measures', async () => {
      const onStuckChange = vi.fn()
      const { hydrate } = await renderToString(<Page bar headerProps={{ onStuckChange }} />)

      await expect(async () => {
        await expect(async () => {
          await act(async () => {
            await hydrate()
          })
          await laidOut()
        }).not.toErrorDev()
      }).not.toWarnDev()

      expect(variable(header(), '--sticky-offset')).not.toBe('')
      expect(covered()[0]).not.toBe('')
      expect(onStuckChange).not.toHaveBeenCalled()
    })

    it('hydrates a reveal bar without a mismatch, hidden until the target is passed', async () => {
      const { hydrate } = await renderToString(<Reveal />)

      await expect(async () => {
        await expect(async () => {
          await act(async () => {
            await hydrate()
          })
          await laidOut()
        }).not.toErrorDev()
      }).not.toWarnDev()

      expect(hiddenMarks(bar())).toEqual([true, true])
    })
  })

  describe('variables', () => {
    it('writes the offsets on the layers and on the page', async () => {
      await render(<Page bar />)
      await laidOut()

      for (const element of [banner(), header(), bar()]) {
        expect(variable(element, '--sticky-offset')).not.toBe('')
        expect(variable(element, '--sticky-available-height')).not.toBe('')
      }
      expect(covered().every(Boolean)).toBe(true)
    })

    it('removes what it wrote on the page and keeps the author inline padding, on unmount', async () => {
      html().style.scrollPaddingTop = '30px'
      const { unmount } = await render(<Page bar />)
      await laidOut()
      expect(covered()[0]).not.toBe('')

      unmount()
      await laidOut()

      expect(html().style.scrollPaddingTop).toBe('30px')
      expect(html().style.scrollPaddingBottom).toBe('')
      expect(covered()).toEqual(['', ''])
      expect(variable(html(), '--sticky-scroll-padding-top')).toBe('')
      expect(html()).not.toHaveAttribute('data-sticky-scroller')
    })

    it('writes on the scroll container around it, not on the page, and takes it back', async () => {
      function Toggle(props: { show?: boolean }) {
        return (
          <div data-testid="scroller" data-scroller="">
            {props.show === false ? null : <Sticky data-testid="layer" data-layer="" />}
          </div>
        )
      }
      const { setProps } = await render(<Toggle />)
      await laidOut()
      expect(covered(scroller())[0]).not.toBe('')
      expect(covered()).toEqual(['', ''])

      await setProps({ show: false })
      await laidOut()

      expect(covered(scroller())).toEqual(['', ''])
      expect(scroller()).not.toHaveAttribute('data-sticky-scroller')
    })
  })

  describe.skipIf(isJSDOM)('stacking', () => {
    it('offsets a layer by the earlier layers of its side and sums them on the page', async () => {
      await render(<Page bar />)
      await laidOut()

      expect(variable(banner(), '--sticky-offset')).toBe('0px')
      expect(variable(header(), '--sticky-offset')).toBe('40px')
      expect(covered()).toEqual(['100px', '50px'])
      expect(padding()).toEqual(['100px', '50px'])

      await scrollPage(600)

      expect(banner().getBoundingClientRect().top).toBeCloseTo(0, 0)
      expect(header().getBoundingClientRect().top).toBeCloseTo(40, 0)
    })

    it('counts a layer that mounts later at its place in the document', async () => {
      const { setProps } = await render(<Page banner={false} />)
      await laidOut()
      expect(variable(header(), '--sticky-offset')).toBe('0px')

      await setProps({ banner: true })
      await laidOut()

      expect(variable(header(), '--sticky-offset')).toBe('40px')
      expect(covered()[0]).toBe('100px')
    })

    it('stacks the bottom layers from the last one up', async () => {
      await render(
        <div>
          <main>{rows(60)}</main>
          <Sticky side="bottom" data-testid="first" data-layer="" data-height="40" />
          <Sticky side="bottom" data-testid="second" data-layer="" data-height="50" />
        </div>,
      )
      await laidOut()

      expect(variable(byTestId('second'), '--sticky-offset')).toBe('0px')
      expect(variable(byTestId('first'), '--sticky-offset')).toBe('50px')
      expect(covered()[1]).toBe('90px')
      expect(byTestId('first').getBoundingClientRect().bottom).toBeCloseTo(
        window.innerHeight - 50,
        0,
      )
    })

    it('leaves a stack={false} layer out of the offsets, the totals and the padding', async () => {
      await render(<Page bannerProps={{ stack: false }} />)
      await scrollPage(200)

      expect(variable(header(), '--sticky-offset')).toBe('0px')
      expect(covered()[0]).toBe('60px')
      expect(padding()[0]).toBe('60px')
    })

    it('counts nothing for a layer the CSS makes static', async () => {
      await render(<Page bannerProps={{ 'data-position': 'static' }} />)
      await scrollPage(200)

      expect(covered()[0]).toBe('60px')
      expect(padding()[0]).toBe('60px')
    })

    it('leaves the scroll padding to the app when any layer says scrollPadding={false}', async () => {
      await render(<Page bar barProps={{ scrollPadding: false }} />)
      await laidOut()

      expect(covered()).toEqual(['100px', '50px'])
      expect(html().style.scrollPaddingTop).toBe('')
      expect(html().style.scrollPaddingBottom).toBe('')
    })

    it('writes the padding again when scrollPadding is turned back on', async () => {
      const { setProps } = await render(<Page headerProps={{ scrollPadding: false }} />)
      await laidOut()
      expect(html().style.scrollPaddingTop).toBe('')

      await setProps({ headerProps: { scrollPadding: true } })
      await laidOut()

      expect(padding()[0]).toBe('100px')
    })

    it.each([
      { name: 'a smaller', author: '30px', expected: '100px' },
      { name: 'a larger', author: '150px', expected: '150px' },
    ])(
      'keeps the larger of the total and $name author padding, and restores it',
      async ({ author, expected }: { author: string; expected: string }) => {
        html().style.scrollPaddingTop = author
        const { unmount } = await render(<Page />)
        await laidOut()
        expect(padding()[0]).toBe(expected)

        unmount()
        await laidOut()

        expect(html().style.scrollPaddingTop).toBe(author)
      },
    )

    it('follows the height of a layer that changes', async () => {
      const { setProps } = await render(<Page />)
      await laidOut()

      await setProps({ bannerProps: { 'data-height': '80' } })

      await waitFor(() => {
        expect(variable(header(), '--sticky-offset')).toBe('80px')
      })
      expect(covered()[0]).toBe('140px')
    })

    it('takes the place a layer moves to by a transition, and lets it run', async () => {
      const { setProps } = await render(<Page headerProps={{ 'data-moving': '' }} />)
      await scrollPage(200)
      await waitFor(() => {
        expect(header().getBoundingClientRect().top).toBeCloseTo(40, 0)
      })
      await waitFor(() => {
        expect(header().getAnimations()).toEqual([])
      })
      await laidOut()
      expect(padding()[0]).toBe('100px')
      const ended: string[][] = []
      // Captured on the document: what was measured before the layer itself hears the end.
      const onEnd = (event: TransitionEvent) => ended.push([event.propertyName, padding()[0]])
      document.addEventListener('transitionend', onEnd, true)
      try {
        await setProps({ headerProps: { 'data-moving': '' }, bannerProps: { 'data-height': '80' } })
        await waitFor(() => {
          expect(ended).toEqual([['top', '140px']])
        })
      } finally {
        document.removeEventListener('transitionend', onEnd, true)
      }
      await laidOut()
      expect(header().getBoundingClientRect().top).toBeCloseTo(80, 0)
      expect(header()).toHaveAttribute('data-stuck')
      expect([covered()[0], padding()[0]]).toEqual(['140px', '140px'])
    })

    it('raises no resize loop error for a column as tall as the space left', async () => {
      const onError = vi.fn()
      window.addEventListener('error', onError)
      try {
        const { setProps } = await render(<Column />)
        await laidOut()
        const height = byTestId('column').offsetHeight
        expect(height).toBe(window.innerHeight - 40)

        await setProps({ headerHeight: '80' })

        await waitFor(() => {
          expect(byTestId('column').offsetHeight).toBe(height - 40)
        })
        await laidOut()
        expect(onError).not.toHaveBeenCalled()
      } finally {
        window.removeEventListener('error', onError)
      }
    })

    it('keeps two scroll containers apart', async () => {
      await render(
        <div>
          <div data-testid="one" data-scroller="">
            <Sticky data-testid="first" data-layer="" data-height="40" />
            {rows(20, 'one')}
          </div>
          <div data-testid="two" data-scroller="">
            <Sticky data-testid="second" data-layer="" data-height="60" />
            {rows(20, 'two')}
          </div>
        </div>,
      )
      await laidOut()

      expect(covered(byTestId('one'))[0]).toBe('40px')
      expect(covered(byTestId('two'))[0]).toBe('60px')
      expect(variable(byTestId('second'), '--sticky-offset')).toBe('0px')
    })

    it('gives a side column the height the other layers leave', async () => {
      await render(
        <div data-testid="scroller" data-scroller="tall">
          <Sticky data-testid="layer-header" data-layer="" data-height="60" />
          <Sticky data-testid="column" data-layer="" data-height="80" stack={false} />
          <div data-spacer="" />
        </div>,
      )
      await laidOut()

      expect(variable(byTestId('column'), '--sticky-available-height')).toBe('440px')
      expect(variable(header(), '--sticky-available-height')).toBe('500px')
      expect(byTestId('column')).not.toHaveAttribute('data-overflowing')
    })

    it.each([{ from: 'half' }, { from: 'nothing' }])(
      'measures the layers of a popup that scales in from $from at their full size',
      async ({ from }: { from: string }) => {
        const ended = vi.fn()
        document.addEventListener('animationend', ended)
        try {
          await render(<Entering from={from} />)
          await laidOut()
          expect(ended).not.toHaveBeenCalled()

          await waitFor(() => {
            expect(ended).toHaveBeenCalledTimes(1)
          })
          await laidOut()

          expect(variable(header(), '--sticky-offset')).toBe('40px')
          expect(padding(scroller())[0]).toBe('100px')
          expect(covered(scroller())[0]).toBe('0px')
          await scrollElement(scroller(), 100)
          expect(banner()).not.toHaveAttribute('data-stuck')
          expect(header()).not.toHaveAttribute('data-stuck')
          await scrollElement(scroller(), 200)
          expect(banner()).toHaveAttribute('data-stuck')
          expect(header()).toHaveAttribute('data-stuck')
          expect(covered(scroller())[0]).toBe('100px')
        } finally {
          document.removeEventListener('animationend', ended)
        }
      },
    )

    it('keeps the mark while CSS keyed on it shrinks the layer, until the scroller grows', async () => {
      await render(
        <Page
          inScroller
          banner={false}
          headerProps={{ 'data-height': '400', 'data-clamped': '' }}
        />,
      )
      const seen: boolean[] = []
      const observer = new MutationObserver(() => {
        seen.push(header().hasAttribute('data-overflowing'))
      })
      observer.observe(header(), { attributeFilter: ['data-overflowing'] })
      try {
        await laidOut()
        await frames(10)
        expect(header()).toHaveAttribute('data-overflowing')
        expect(header().offsetHeight).toBe(SCROLLER)
        expect(seen.filter((marked) => !marked)).toEqual([])

        await act(async () => {
          scroller().style.height = '500px'
        })
        await waitFor(() => {
          expect(header()).not.toHaveAttribute('data-overflowing')
        })
        await laidOut()
        expect(header().offsetHeight).toBe(400)
      } finally {
        observer.disconnect()
      }
    })

    it('marks a layer taller than the space left', async () => {
      await render(<Page inScroller banner={false} headerProps={{ 'data-height': '400' }} />)
      await laidOut()

      expect(header()).toHaveAttribute('data-overflowing')
    })
  })

  describe.skipIf(isJSDOM)('stuck', () => {
    it.each([
      { name: 'the page', inScroller: false },
      { name: 'an element scroller', inScroller: true },
    ])(
      'is stuck only while it holds its edge, in $name',
      async ({ inScroller }: { inScroller: boolean }) => {
        const onStuckChange = vi.fn()
        await render(
          <div>
            <div style={{ height: inScroller ? '0px' : '1px' }} />
            <Page inScroller={inScroller} banner={false} headerProps={{ onStuckChange }} />
          </div>,
        )
        await laidOut()
        expect(header()).not.toHaveAttribute('data-stuck')
        expect(onStuckChange).not.toHaveBeenCalled()
        const scroll = (top: number) =>
          inScroller ? scrollElement(scroller(), top) : scrollPage(top)

        await scroll(200)

        expect(header()).toHaveAttribute('data-stuck')
        expect(changes(onStuckChange)).toEqual([[true, 'scroll']])
        expect(onStuckChange.mock.lastCall![1].trigger).toBe(header())
        expect(onStuckChange.mock.lastCall![1].event.type).toBe('scroll')

        await scroll(0)

        expect(header()).not.toHaveAttribute('data-stuck')
        expect(changes(onStuckChange)).toEqual([
          [true, 'scroll'],
          [false, 'scroll'],
        ])
      },
    )

    it('stays stuck while the end of its containing block pushes it out, and covers less', async () => {
      await render(<Section />)
      await laidOut()
      expect(header()).not.toHaveAttribute('data-stuck')
      expect(covered(scroller())[0]).toBe('60px')

      await scrollElement(scroller(), 100)
      expect(header()).toHaveAttribute('data-stuck')
      expect(covered(scroller())[0]).toBe('60px')

      await scrollElement(scroller(), 170)
      expect(header()).toHaveAttribute('data-stuck')
      expect(covered(scroller())[0]).toBe('30px')

      await scrollElement(scroller(), 400)
      expect(header()).toHaveAttribute('data-stuck')
      expect(covered(scroller())[0]).toBe('0px')
    })

    it('sticks a bottom layer while its place is below, and lets go after a resize', async () => {
      const onStuckChange = vi.fn()
      await render(
        <div data-testid="scroller" data-scroller="">
          <div style={{ height: '320px' }} />
          <Sticky
            side="bottom"
            data-testid="layer-bar"
            data-layer=""
            data-height="50"
            onStuckChange={onStuckChange}
          />
        </div>,
      )
      await laidOut()
      expect(bar()).toHaveAttribute('data-stuck')
      expect(bar().getBoundingClientRect().bottom).toBeCloseTo(
        scroller().getBoundingClientRect().bottom,
        0,
      )

      await act(async () => {
        scroller().style.height = '500px'
      })

      await waitFor(() => {
        expect(bar()).not.toHaveAttribute('data-stuck')
      })
      expect(onStuckChange.mock.lastCall![0]).toBe(false)
      expect(onStuckChange.mock.lastCall![1].reason).toBe('container-resize')
    })

    it('sticks a bottom layer when the content beside it grows, without a scroll', async () => {
      const { setProps } = await render(<Growing />)
      await laidOut()
      expect(bar()).not.toHaveAttribute('data-stuck')
      expect(covered(scroller())[1]).toBe('0px')

      await setProps({ long: true })

      await waitFor(() => {
        expect(bar()).toHaveAttribute('data-stuck')
      })
      expect(covered(scroller())[1]).toBe('50px')
      expect(scroller().scrollTop).toBe(0)
    })

    it('covers its box past a negative inset', async () => {
      await render(<Page inScroller banner={false} headerProps={{ 'data-inset': '-20' }} />)
      await laidOut()

      await scrollElement(scroller(), 300)

      expect(offsetIn(header(), scroller())).toBeCloseTo(-20, 0)
      expect(header()).toHaveAttribute('data-stuck')
      expect(covered(scroller())[0]).toBe('40px')
      expect(padding(scroller())[0]).toBe('40px')
    })

    it('is never stuck when fixed, and still covers', async () => {
      await render(<Page banner={false} headerProps={{ 'data-position': 'fixed' }} />)
      await laidOut()

      await scrollPage(400)

      expect(header()).not.toHaveAttribute('data-stuck')
      expect(covered()[0]).toBe('60px')
    })
  })

  describe.skipIf(isJSDOM)('focus is not left under a layer', () => {
    it.each([
      { name: 'the page', inScroller: false },
      { name: 'an element scroller', inScroller: true },
    ])(
      'keeps the focused element uncovered through Tab and Shift+Tab, in $name',
      async ({ inScroller }: { inScroller: boolean }) => {
        const userEvent = await browser()
        await render(<Page inScroller={inScroller} bar before={40} />)
        await laidOut()
        const port = () => (inScroller ? scroller().getBoundingClientRect() : null)
        const top = () => (port()?.top ?? 0) + TOP
        const bottom = () => (port()?.bottom ?? window.innerHeight) - 50
        const steps = Math.ceil((inScroller ? SCROLLER : window.innerHeight) / ROW) + 4
        await focusNow(byTestId('row-0'))

        for (let index = 1; index <= steps; index += 1) {
          await real(() => userEvent.tab())
          expect(document.activeElement).toBe(byTestId(`row-${index}`))
          expectUncovered(document.activeElement!, top(), bottom())
        }
        expect(inScroller ? scroller().scrollTop : window.scrollY).toBeGreaterThan(0)

        for (let index = steps - 1; index >= 0; index -= 1) {
          await real(() => userEvent.tab({ shift: true }))
          expect(document.activeElement).toBe(byTestId(`row-${index}`))
          expectUncovered(document.activeElement!, top(), bottom())
        }
      },
    )

    it.each([
      { name: 'an anchor target in the page', inScroller: false },
      { name: 'an anchor target in an element scroller', inScroller: true },
    ])('scrolls $name below the layers', async ({ inScroller }: { inScroller: boolean }) => {
      await render(<Page inScroller={inScroller} />)
      await laidOut()

      await act(async () => {
        byTestId('target').scrollIntoView()
      })
      await laidOut()

      const container = inScroller ? scroller() : undefined
      expect(offsetIn(byTestId('target'), container)).toBeGreaterThanOrEqual(TOP - 1)
      expect(offsetIn(byTestId('target'), container)).toBeLessThanOrEqual(TOP + 1)
    })

    it.each([{ by: 'a press' }, { by: 'Enter' }])(
      'lands a jump from a link inside a layer below the layers, by $by',
      async ({ by }: { by: string }) => {
        const userEvent = await browser()
        await render(<Page />)
        await laidOut()
        await scrollPage(200)

        if (by === 'Enter') {
          await focusNow(byTestId('jump'))
          await real(() => userEvent.keyboard('{Enter}'))
        } else {
          await press(byTestId('jump'))
        }

        await waitFor(() => {
          expect(window.location.hash).toBe('#sticky-target')
        })
        await laidOut()
        expect(offsetIn(byTestId('target'))).toBeGreaterThanOrEqual(TOP - 1)
        expect(offsetIn(byTestId('target'))).toBeLessThanOrEqual(TOP + 1)
      },
    )

    it('drops the padding while a layer holds focus, the author padding too', async () => {
      html().style.scrollPaddingTop = '150px'
      await render(<Page bar />)
      await laidOut()
      expect(padding()).toEqual(['150px', '50px'])

      await focusNow(byTestId('search'))
      expect(padding()).toEqual(['0px', '0px'])

      await focusNow(byTestId('row-0'))
      expect(padding()).toEqual(['150px', '50px'])
    })

    it.each([
      { name: 'the page', inScroller: false },
      { name: 'an element scroller', inScroller: true },
    ])(
      'does not move $name for focus() or typing inside a layer',
      async ({ inScroller }: { inScroller: boolean }) => {
        const userEvent = await browser()
        await render(<Page inScroller={inScroller} bar />)
        await laidOut()
        if (inScroller) {
          await scrollElement(scroller(), 500)
        } else {
          await scrollPage(500)
        }
        const position = () => [window.scrollY, inScroller ? scroller().scrollTop : 0]
        const at = position()

        for (const id of ['jump', 'search', 'bar-button']) {
          await focusNow(byTestId(id))
          expect(position()).toEqual(at)
          await act(async () => byTestId(id).blur())
        }

        await focusNow(byTestId('search'))
        await real(() => userEvent.keyboard('abc'))
        await laidOut()

        expect(byTestId<HTMLInputElement>('search').value).toBe('abc')
        expect(position()).toEqual(at)
      },
    )

    it('does not move the page for a press into an input of a layer, or typing there', async () => {
      const userEvent = await browser()
      await render(<Page />)
      await scrollPage(500)

      await press(byTestId('search'))
      await real(() => userEvent.keyboard('abc'))
      await laidOut()

      expect(document.activeElement).toBe(byTestId('search'))
      expect(byTestId<HTMLInputElement>('search').value).toBe('abc')
      expect(window.scrollY).toBe(500)
    })

    it('drops the padding of the scroll container of the focused layer only', async () => {
      const userEvent = await browser()
      await render(<Nested />)
      await laidOut()
      await scrollElement(scroller(), 200)
      expect([padding()[0], padding(scroller())[0]]).toEqual(['60px', '40px'])

      await focusNow(byTestId('inner-search'))
      await real(() => userEvent.keyboard('abc'))
      await laidOut()

      expect([padding()[0], padding(scroller())[0]]).toEqual(['60px', '0px'])
      expect([window.scrollY, scroller().scrollTop]).toEqual([0, 200])

      await focusNow(byTestId('search'))
      expect([padding()[0], padding(scroller())[0]]).toEqual(['0px', '40px'])
      expect([window.scrollY, scroller().scrollTop]).toEqual([0, 200])
    })

    it.each([
      { name: 'a scroller in the same shadow root', inScroller: true, from: 'nothing' },
      { name: 'a scroller in the same shadow root', inScroller: true, from: 'a row' },
      { name: 'the page around the shadow root', inScroller: false, from: 'nothing' },
      { name: 'the page around the shadow root', inScroller: false, from: 'a row' },
    ])(
      'does not move $name for focus and typing in a layer, coming from $from',
      async ({ inScroller, from }: { inScroller: boolean; from: string }) => {
        const userEvent = await browser()
        const shadow = createShadowHost()
        try {
          const { unmount } = await render(<Page inScroller={inScroller} />, {
            container: shadow.container,
          })
          await laidOut()
          const port = () => (inScroller ? shadow.find('scroller') : html())
          await act(async () => {
            port().scrollTop = 500
          })
          await laidOut()
          if (from === 'a row') {
            await act(async () => shadow.find('row-14').focus({ preventScroll: true }))
            await laidOut()
          }

          await focusNow(shadow.find('search'))
          await real(() => userEvent.keyboard('abc'))
          await laidOut()

          expect(shadow.find<HTMLInputElement>('search').value).toBe('abc')
          expect(port().scrollTop).toBe(500)

          await focusNow(shadow.find('row-14'))
          expect(padding(port())[0]).toBe(`${TOP}px`)
          unmount()
        } finally {
          shadow.remove()
        }
      },
    )

    it.each([
      { name: 'below the layer', triggerHeight: '60px' },
      { name: 'over the layer', triggerHeight: undefined },
    ])(
      'does not move the page for a popup portaled out of a layer, opening $name',
      async ({ triggerHeight }: { triggerHeight: string | undefined }) => {
        const userEvent = await browser()
        await render(<WithPopover triggerHeight={triggerHeight} />)
        await scrollPage(500)

        await press(byTestId('trigger'))
        await waitFor(() => {
          expect(document.activeElement).toBe(screen.getByTestId('popup-input'))
        })
        await real(() => userEvent.keyboard('abc'))
        await laidOut()

        expect(byTestId<HTMLInputElement>('popup-input').value).toBe('abc')
        expect(window.scrollY).toBe(500)
      },
    )

    it('lands a jump from a link in a popup of a layer below the layer', async () => {
      await render(<WithPopover triggerHeight="60px" />)
      await scrollPage(500)
      await press(byTestId('trigger'))
      await waitFor(() => {
        expect(document.activeElement).toBe(screen.getByTestId('popup-input'))
      })
      expect(offsetIn(byTestId('target'))).toBeGreaterThan(200)

      await press(byTestId('popup-jump'))

      await waitFor(() => {
        expect(window.location.hash).toBe('#sticky-target')
      })
      await laidOut()
      expect(Math.abs(offsetIn(byTestId('target')) - 60)).toBeLessThanOrEqual(1)
    })

    it.skipIf(!Virtualizer)(
      'gives a virtualizer in the same scroller the padding to land below the header',
      async () => {
        const actionsRef: { current: any } = { current: null }
        await render(
          <div data-testid="scroller" data-scroller="">
            <Sticky data-testid="layer-header" data-layer="" data-height="60" />
            <Virtualizer
              items={Array.from({ length: 200 }, (_, index) => index)}
              actionsRef={actionsRef}
              scrollElement={null}
              estimatedItemHeight={ROW}
            >
              {(item: number, index: number, rowProps: Record<string, any>) => (
                <div {...rowProps} className="vt-row" data-testid={`vt-${index}`}>
                  Row {item}
                </div>
              )}
            </Virtualizer>
          </div>,
        )
        await laidOut()

        await act(async () => {
          actionsRef.current.scrollToIndex(100, { align: 'start' })
        })

        await waitFor(() => {
          expect(Math.abs(offsetIn(byTestId('vt-100'), scroller()) - 60)).toBeLessThanOrEqual(1)
        })
      },
    )
  })

  describe('prop: revealTarget', () => {
    it('keeps the element hidden and inert with null, and warns', async () => {
      await expect(async () => {
        await render(
          <Sticky data-testid="layer" revealTarget={null}>
            Text
          </Sticky>,
        )
        await realWait(20)
      }).toWarnDev('revealTarget')

      expect(hiddenMarks(byTestId('layer'))).toEqual([true, true])
    })

    it('shows the element once the prop is removed', async () => {
      const { setProps } = await render(<Reveal />)
      await laidOut()
      expect(hiddenMarks(bar())).toEqual([true, true])

      await setProps({ omit: true })

      await waitFor(() => {
        expect(hiddenMarks(bar())).toEqual([false, false])
      })
    })

    describe.skipIf(isJSDOM)('in a browser', () => {
      it('reveals only once the target is behind the top layers, and hides on the way back', async () => {
        const onRevealedChange = vi.fn()
        await render(<Reveal barProps={{ onRevealedChange }} />)
        await laidOut()
        expect(passedAt()).toBeGreaterThan(window.innerHeight)
        expect(hiddenMarks(bar())).toEqual([true, true])
        const at = passedAt()

        await scrollPage(at - 300)
        expect(hiddenMarks(bar())).toEqual([true, true])
        await scrollPage(at - 3)
        expect(hiddenMarks(bar())).toEqual([true, true])
        expect(onRevealedChange).not.toHaveBeenCalled()

        await scrollPage(at + 3)
        expect(hiddenMarks(bar())).toEqual([false, false])
        expect(changes(onRevealedChange)).toEqual([[true, 'scroll']])
        expect(onRevealedChange.mock.lastCall![1].trigger).toBe(bar())

        await scrollPage(at - 300)
        expect(hiddenMarks(bar())).toEqual([true, true])
        expect(changes(onRevealedChange)).toEqual([
          [true, 'scroll'],
          [false, 'scroll'],
        ])
      })

      it('works in an element scroller', async () => {
        await render(<Reveal inScroller />)
        await laidOut()
        expect(hiddenMarks(bar())).toEqual([true, true])

        await scrollElement(scroller(), 1500)
        expect(hiddenMarks(bar())).toEqual([false, false])

        await scrollElement(scroller(), 0)
        expect(hiddenMarks(bar())).toEqual([true, true])
      })

      it('takes an element as the target', async () => {
        const element = document.createElement('div')
        element.style.cssText = 'position:absolute;top:100px;height:40px;width:10px'
        document.body.append(element)
        try {
          await render(<Reveal revealTarget={element} />)
          await laidOut()
          expect(hiddenMarks(bar())).toEqual([true, true])

          await scrollPage(400)

          expect(hiddenMarks(bar())).toEqual([false, false])
        } finally {
          element.remove()
        }
      })

      it('counts in the scroll padding while hidden, and in the covered space once revealed', async () => {
        await render(<Reveal />)
        await laidOut()
        const read = () => [covered()[1], variable(html(), '--sticky-scroll-padding-bottom')]
        expect(read()).toEqual(['0px', '50px'])

        await scrollPage(passedAt() + 200)

        expect(read()).toEqual(['50px', '50px'])
      })

      it('stays revealed while it holds focus, and hides once focus left', async () => {
        const onRevealedChange = vi.fn()
        await render(<Reveal barProps={{ onRevealedChange }} />)
        await laidOut()
        await scrollPage(passedAt() + 200)
        await focusNow(byTestId('bar-button'))
        expect(document.activeElement).toBe(byTestId('bar-button'))

        await scrollPage(0)
        expect(hiddenMarks(bar())).toEqual([false, false])
        expect(document.activeElement).toBe(byTestId('bar-button'))

        await focusNow(byTestId('search'))

        await waitFor(() => {
          expect(hiddenMarks(bar())).toEqual([true, true])
        })
        expect(changes(onRevealedChange).at(-1)).toEqual([false, 'focus-out'])
      })

      it('takes no focus while hidden', async () => {
        await render(<Reveal barProps={{ 'data-shown': '' }} />)
        await laidOut()
        expect(hiddenMarks(bar())).toEqual([true, true])
        expect(getComputedStyle(byTestId('bar-button')).visibility).toBe('visible')

        await focusNow(byTestId('bar-button'))

        expect(document.activeElement).not.toBe(byTestId('bar-button'))
      })

      it('hides and warns when the target is removed', async () => {
        const onRevealedChange = vi.fn()
        const { setProps } = await render(<Reveal barProps={{ onRevealedChange }} />)
        await laidOut()
        await scrollPage(passedAt() + 200)
        expect(hiddenMarks(bar())).toEqual([false, false])

        await expect(async () => {
          await setProps({ target: false })
          await laidOut()
          await realWait(20)
        }).toWarnDev('revealTarget')

        expect(hiddenMarks(bar())).toEqual([true, true])
        expect(changes(onRevealedChange).at(-1)).toEqual([false, 'target-missing'])
      })
    })
  })

  describe.skipIf(isJSDOM)('back to top', () => {
    it.each([
      { name: 'the element itself', inside: false },
      { name: 'a link inside', inside: true },
    ])(
      'covers nothing and shows once the top is passed, with $name as the fixed link',
      async ({ inside }: { inside: boolean }) => {
        const userEvent = await browser()
        await render(<BackToTop inside={inside} />)
        await laidOut()
        const link = () => (inside ? bar().querySelector('a')! : bar())
        expect(link().tagName).toBe('A')
        expect(hiddenMarks(bar())).toEqual([true, true])

        await scrollPage(600)
        expect(hiddenMarks(bar())).toEqual([false, false])
        expect(bar()).not.toHaveAttribute('data-stuck')
        expect(covered()).toEqual(['0px', '0px'])
        expect(html().style.scrollPaddingBottom).toBe('')

        await real(() => userEvent.click(link()))
        await frames(3)

        await waitFor(() => {
          expect(window.scrollY).toBe(0)
        })
        await waitFor(() => {
          expect(hiddenMarks(bar())).toEqual([true, true])
        })
        await settle()
      },
    )
  })
})
