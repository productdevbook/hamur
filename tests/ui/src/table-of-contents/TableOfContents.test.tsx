import * as React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import { Sticky } from '@base-ui/react/sticky'
import {
  Doc,
  END,
  PORT,
  SECTIONS,
  SHORT_END,
  SHORT_TAIL,
  Sections,
  TableOfContents,
  Toc,
  byTestId,
  clickUnfollowed,
  createShadowHost,
  current,
  dispatch,
  heading,
  item,
  laidOut,
  link,
  quiet,
  realWait,
  root,
  scrollTo,
  scroller,
  useSectionLayout,
} from './fixtures'

/**
 * The behavior tests of TableOfContents. Upstream has no such part, so this file is the spec: it is
 * written once in the neutral form and runs on every adapter.
 *
 * jsdom has no layout, scrolls nothing for a fragment and never fires `scrollend`: there the sizes
 * come from the fixtures and a jump's scroll is set by the test. What a real jump, a real key or a
 * style decides runs in the browsers only.
 */

const changes = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map(([value, details]) => [value, details.reason])

const userEvent = async () => (await import('vitest/browser')).userEvent

const real = async (input: () => Promise<unknown>) => {
  await act(async () => {
    await input()
  })
  await laidOut()
}

const isChromium = () => !isJSDOM && /Chrome\//.test(navigator.userAgent)

const press = (id: string, init: MouseEventInit = {}) => clickUnfollowed(link(id), init)

/** A press the browser follows: the URL changes, and in a browser the page scrolls. */
const follow = (element: Element) =>
  dispatch(element, new MouseEvent('click', { bubbles: true, cancelable: true, composed: true }))

describe('<TableOfContents />', () => {
  const { render, renderToString } = createRenderer()
  useSectionLayout()

  beforeEach(async () => {
    if (!isJSDOM) {
      const { commands } = await import('vitest/browser')
      await (commands as any).parkPointer()
    }
  })

  const show = async (node: React.ReactElement<any>, options?: any) => {
    const result = await render(node, options)
    await laidOut()
    return result
  }

  describe('markup', () => {
    it('renders a nav, a ul, an li and an a with the href', async () => {
      await show(<Doc />)

      expect(root().tagName).toBe('NAV')
      expect(byTestId('list').tagName).toBe('UL')
      expect(item('one').tagName).toBe('LI')
      expect(link('one').tagName).toBe('A')
      expect(link('one')).toHaveAttribute('href', '#one')
    })

    it('names the landmark "On this page"', async () => {
      await show(<Doc />)

      expect(screen.getByRole('navigation', { name: 'On this page' })).toBe(root())
    })

    it('names the landmark from labels.root, and follows a change of it', async () => {
      const { setProps } = await show(<Doc rootProps={{ labels: { root: 'Contents' } }} />)
      expect(root()).toHaveAttribute('aria-label', 'Contents')

      await setProps({ rootProps: { labels: { root: 'Inhalt' } } })

      expect(root()).toHaveAttribute('aria-label', 'Inhalt')
    })

    it('takes the aria-label the app gives', async () => {
      await show(<Doc rootProps={{ 'aria-label': 'Sections' }} />)

      expect(screen.getByRole('navigation', { name: 'Sections' })).toBe(root())
    })

    it('takes the aria-labelledby the app gives, with no default name beside it', async () => {
      await show(
        <div>
          <h2 id="toc-title">Guide</h2>
          <Doc rootProps={{ 'aria-labelledby': 'toc-title' }} />
        </div>,
      )

      expect(screen.getByRole('navigation', { name: 'Guide' })).toBe(root())
      expect(root()).not.toHaveAttribute('aria-label')
    })

    it('renders the List as another element through render', async () => {
      await show(
        <TableOfContents.Root>
          <TableOfContents.List data-testid="list" render={<ol />}>
            <TableOfContents.Item>
              <TableOfContents.Link href="#one">one</TableOfContents.Link>
            </TableOfContents.Item>
          </TableOfContents.List>
        </TableOfContents.Root>,
      )

      expect(byTestId('list').tagName).toBe('OL')
    })

    it('hands className the value of the Root and the active state of the Item and the Link', async () => {
      await show(
        <div>
          <TableOfContents.Root
            data-testid="root"
            className={(state: { value: string | null }) => `value-${state.value}`}
          >
            <TableOfContents.List>
              {['one', 'two'].map((id) => (
                <TableOfContents.Item
                  key={id}
                  data-testid={`item-${id}`}
                  className={(state: { active: boolean }) => `item-${state.active}`}
                >
                  <TableOfContents.Link
                    data-testid={`link-${id}`}
                    href={`#${id}`}
                    className={(state: { active: boolean }) => `link-${state.active}`}
                  >
                    {id}
                  </TableOfContents.Link>
                </TableOfContents.Item>
              ))}
            </TableOfContents.List>
          </TableOfContents.Root>
          <div data-testid="scroller" data-scroller="">
            <Sections sections={SECTIONS.slice(0, 2)} />
          </div>
        </div>,
      )

      expect(root()).toHaveClass('value-one')
      expect(item('one')).toHaveClass('item-true')
      expect(link('one')).toHaveClass('link-true')
      expect(item('two')).toHaveClass('item-false')
      expect(link('two')).toHaveClass('link-false')
    })

    it('marks the current Item of a nested List and not the Item around it', async () => {
      await show(
        <div>
          <TableOfContents.Root>
            <TableOfContents.List>
              <TableOfContents.Item data-testid="item-one">
                <TableOfContents.Link data-testid="link-one" href="#one">
                  one
                </TableOfContents.Link>
                <TableOfContents.List data-testid="nested">
                  <TableOfContents.Item data-testid="item-two">
                    <TableOfContents.Link data-testid="link-two" href="#two">
                      two
                    </TableOfContents.Link>
                  </TableOfContents.Item>
                </TableOfContents.List>
              </TableOfContents.Item>
            </TableOfContents.List>
          </TableOfContents.Root>
          <div data-testid="scroller" data-scroller="">
            <Sections sections={SECTIONS.slice(0, 2)} />
          </div>
        </div>,
      )
      await scrollTo(600)

      expect(current()).toEqual(['two'])
      expect(item('two')).toHaveAttribute('data-active')
      expect(item('one')).not.toHaveAttribute('data-active')
      expect(link('one')).not.toHaveAttribute('data-active')
    })

    it("lets the app's aria-current win", async () => {
      await show(<Doc linkProps={{ 'aria-current': 'step' }} />)

      expect(link('one')).toHaveAttribute('aria-current', 'step')
    })
  })

  describe('the current section', () => {
    it('is the first at the start, reported with the reason initial', async () => {
      const onValueChange = vi.fn()
      await show(<Doc rootProps={{ onValueChange }} />)

      expect(current()).toEqual(['one'])
      expect(changes(onValueChange)).toEqual([['one', 'initial']])
    })

    it('follows the scroll, with data-active on its Item and Link only', async () => {
      const onValueChange = vi.fn()
      await show(<Doc rootProps={{ onValueChange }} />)

      await scrollTo(700)

      expect(current()).toEqual(['two'])
      expect(link('two')).toHaveAttribute('aria-current', 'location')
      for (const id of ['one', 'two', 'three', 'four']) {
        expect(item(id).hasAttribute('data-active')).toBe(id === 'two')
        expect(link(id).hasAttribute('data-active')).toBe(id === 'two')
      }
      expect(changes(onValueChange).slice(1)).toEqual([['two', 'scroll']])
      expect(onValueChange.mock.calls[1][1].event.type).toBe('scroll')
    })

    it('takes the next section early only while the one before is over half a scrollport behind', async () => {
      await show(<Doc />)

      await scrollTo(1400 - PORT / 2 - 50)
      expect(current()).toEqual(['two'])

      await scrollTo(1400 - PORT / 2 + 50)
      expect(current()).toEqual(['three'])
    })

    it('is a short last section at the end of the scroll, and not before', async () => {
      await show(<Doc />)

      await scrollTo(1650)
      expect(current()).toEqual(['three'])

      await scrollTo(END)
      expect(current()).toEqual(['four'])
    })

    it('gives each of the short sections at the end its turn', async () => {
      await show(<Doc sections={SHORT_TAIL} />)
      const seen: string[] = []

      for (const top of [0, 475, 490, SHORT_END]) {
        await scrollTo(top)
        seen.push(...current())
      }

      expect(seen).toEqual(['one', 'two', 'three', 'four'])
    })

    it('leaves out a Link with no section', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      await show(<Doc ids={['one', 'missing', 'two']} sections={SECTIONS.slice(0, 2)} />)

      await scrollTo(600)

      expect(current()).toEqual(['two'])
      vi.mocked(console.warn).mockRestore()
    })

    it('follows a section that mounts late', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { setProps } = await show(<Doc ids={['one', 'two']} sections={SECTIONS.slice(0, 1)} />)
      expect(current()).toEqual(['one'])

      await setProps({ sections: SECTIONS.slice(0, 3) })
      await laidOut()
      await scrollTo(700)

      expect(current()).toEqual(['two'])
      vi.mocked(console.warn).mockRestore()
    })

    it('follows Links that are added and removed', async () => {
      const { setProps } = await show(<Doc ids={['one', 'two']} />)
      await scrollTo(1400)
      expect(current()).toEqual(['two'])

      await setProps({ ids: ['one', 'two', 'three'] })
      await laidOut()
      expect(current()).toEqual(['three'])

      await setProps({ ids: ['one', 'two'] })
      await laidOut()
      expect(current()).toEqual(['two'])
    })

    it('follows a changed href', async () => {
      const Changing = ({ id = 'two' }: { id?: string }) => <Doc ids={['one', id]} />
      const { setProps } = await show(<Changing />)
      await scrollTo(1400)
      expect(current()).toEqual(['two'])

      await setProps({ id: 'three' })
      await laidOut()

      expect(current()).toEqual(['three'])
    })

    it('follows a scroll container that is empty at the start', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { setProps } = await show(<Doc ids={['one', 'two']} sections={[]} />)
      expect(current()).toEqual([])

      await setProps({ sections: SECTIONS })
      await laidOut()
      expect(current()).toEqual(['one'])

      await scrollTo(700)
      expect(current()).toEqual(['two'])
      vi.mocked(console.warn).mockRestore()
    })

    // The list scrolls with the sections, and its second Link takes two lines while it is current:
    // half a scrollport ahead of the second section is 480, and 500 once it is.
    it.skipIf(isJSDOM)('keeps the section whose mark pushes it down again', async () => {
      const onValueChange = vi.fn()
      await show(
        <div data-testid="scroller" data-scroller="" data-flow="">
          <TableOfContents.Root data-testid="root" onValueChange={onValueChange}>
            <TableOfContents.List>
              {[
                { id: 'one', text: 'One' },
                { id: 'two', text: 'Section two here' },
                { id: 'three', text: 'Three' },
                { id: 'four', text: 'Four' },
              ].map(({ id, text }) => (
                <TableOfContents.Item key={id}>
                  <TableOfContents.Link href={`#${id}`}>{text}</TableOfContents.Link>
                </TableOfContents.Item>
              ))}
            </TableOfContents.List>
          </TableOfContents.Root>
          <Sections />
        </div>,
      )
      expect(root().offsetHeight).toBe(80)
      const seen: string[] = []

      for (const top of [476, 484, 490, 488, 484, 486, 520, 498]) {
        await scrollTo(top)
        await realWait(100)
        seen.push(`${top} ${current()} ${root().offsetHeight}`)
      }

      expect(seen).toEqual([
        '476 one 80',
        '484 two 100',
        '490 two 100',
        '488 one 80',
        '484 one 80',
        '486 two 100',
        '520 two 100',
        '498 one 80',
      ])
      expect(changes(onValueChange).slice(1)).toEqual([
        ['two', 'scroll'],
        ['one', 'scroll'],
        ['two', 'scroll'],
        ['one', 'scroll'],
      ])
    })

    it.skipIf(isJSDOM)('reads again when the content above grows', async () => {
      await show(<Doc />)
      // Scroll anchoring would move the scroll along with the content.
      scroller().style.overflowAnchor = 'none'
      await scrollTo(700)
      expect(current()).toEqual(['two'])

      await act(async () => {
        ;(heading('one').parentElement as HTMLElement).style.height = '1400px'
      })

      await waitFor(() => expect(current()).toEqual(['one']))
    })

    it.skipIf(isJSDOM).each([
      { name: 'the scroll-padding of the scroller', scrollerPadding: '150px', margin: '0px' },
      { name: 'the scroll-margin of the section', scrollerPadding: '0px', margin: '150px' },
    ])('reads under $name', async ({ scrollerPadding, margin }) => {
      await show(<Doc />)
      await scrollTo(200)
      // Half-scrollport rule: at 200 the next one is still too far without the inset.
      expect(current()).toEqual(['one'])

      await act(async () => {
        scroller().style.scrollPaddingTop = scrollerPadding
        heading('two').style.scrollMarginTop = margin
      })
      await scrollTo(451)

      expect(current()).toEqual(['two'])
    })

    it('follows the sections of a scroll container inside a shadow root', async () => {
      const shadow = createShadowHost()
      try {
        const { unmount } = await show(<Doc />, { container: shadow.container })
        const port = shadow.shadowRoot.querySelector<HTMLElement>('[data-scroller]')!
        expect(current(shadow.shadowRoot)).toEqual(['one'])

        await scrollTo(700, port)

        expect(current(shadow.shadowRoot)).toEqual(['two'])
        unmount()
      } finally {
        shadow.remove()
      }
    })

    it('follows a URL of the current page and never one of another', async () => {
      const page = window.location.href.split('#')[0]
      const hrefs = [`${page}#one`, `${page}#two`, '/elsewhere#three']
      await show(
        <div>
          <TableOfContents.Root>
            <TableOfContents.List>
              {hrefs.map((href, index) => (
                <TableOfContents.Item key={href}>
                  <TableOfContents.Link data-testid={`link-${index}`} href={href}>
                    {index}
                  </TableOfContents.Link>
                </TableOfContents.Item>
              ))}
            </TableOfContents.List>
          </TableOfContents.Root>
          <div data-testid="scroller" data-scroller="">
            <Sections />
          </div>
        </div>,
      )

      await scrollTo(1400)

      expect(current()).toEqual(['two'])
    })

    // Chrome implements the draft the rule comes from (CSS Overflow 5, §3.1.8). Sections here are
    // a scrollport apart or at the end, where the two agree.
    it.skipIf(!isChromium()).each([
      { name: 'long sections', sections: SECTIONS, tops: [0, 300, 600, 1000, 1400, 1650, END] },
      {
        name: 'a long last section',
        sections: [...SECTIONS.slice(0, 3), { id: 'four', height: 500 }],
        tops: [0, 599, 601, 1199, 1250, 1400, 2000, 2200, 2300],
      },
    ])('agrees with :target-current over $name', async ({ sections, tops }) => {
      expect(CSS.supports('scroll-target-group', 'auto')).toBe(true)
      await show(<Doc sections={sections} rootProps={{ 'data-native': '' }} />)
      const read = () =>
        sections.map(({ id }) => id).filter((id) => link(id).matches(':target-current'))
      const ours: string[] = []
      const native: string[] = []

      for (const top of tops) {
        await scrollTo(top)
        ours.push(`${top} ${current()}`)
        native.push(`${top} ${read()}`)
      }

      expect(ours).toEqual(native)
    })
  })

  describe('prop: value', () => {
    it('keeps the value it is given, and asks for the other one', async () => {
      const onValueChange = vi.fn()
      const rootProps = { value: 'one', onValueChange }
      const { setProps } = await show(<Doc rootProps={rootProps} />)

      await scrollTo(700)
      expect(current()).toEqual(['one'])
      expect(changes(onValueChange)).toEqual([['two', 'scroll']])

      await setProps({ rootProps: { value: 'three', onValueChange } })
      await laidOut()
      expect(current()).toEqual(['three'])
    })

    it('marks defaultValue until a section is found', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const onValueChange = vi.fn()
      await show(
        <Doc
          sections={[]}
          ids={['one', 'two']}
          rootProps={{ defaultValue: 'two', onValueChange }}
        />,
      )

      expect(current()).toEqual(['two'])
      expect(onValueChange).not.toHaveBeenCalled()
      vi.mocked(console.warn).mockRestore()
    })

    it('becomes null once the sections it had found are gone', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const onValueChange = vi.fn()
      const { setProps } = await show(<Doc ids={['one', 'two']} rootProps={{ onValueChange }} />)
      expect(current()).toEqual(['one'])

      await setProps({ sections: [] })

      await waitFor(() => expect(current()).toEqual([]))
      expect(onValueChange.mock.calls.at(-1)![0]).toBe(null)
      vi.mocked(console.warn).mockRestore()
    })

    it('keeps the old value when the change is canceled, and asks again for a press', async () => {
      const onValueChange = vi.fn((_: string | null, details: { cancel(): void }) =>
        details.cancel(),
      )
      await show(<Doc rootProps={{ defaultValue: 'one', onValueChange }} />)
      onValueChange.mockClear()

      await scrollTo(700)
      await scrollTo(710)
      expect(current()).toEqual(['one'])
      expect(onValueChange).toHaveBeenCalledTimes(1)

      await press('two')
      expect(current()).toEqual(['one'])
      expect(onValueChange).toHaveBeenCalledTimes(2)
    })
  })

  describe('pressing a Link', () => {
    it('makes its section current at once, with the event and the Link in the details', async () => {
      const onValueChange = vi.fn()
      await show(<Doc rootProps={{ onValueChange }} />)

      await press('three')

      expect(current()).toEqual(['three'])
      expect(changes(onValueChange).slice(1)).toEqual([['three', 'link-press']])
      const details = onValueChange.mock.calls[1][1]
      expect(details.event.type).toBe('click')
      expect(details.trigger).toBe(link('three'))
    })

    it('keeps it while the scroll passes the sections between, and releases it by the next scroll', async () => {
      const onValueChange = vi.fn()
      await show(<Doc rootProps={{ onValueChange }} />)

      await press('three')
      for (const top of [200, 700, 1100, 1400]) {
        await scrollTo(top)
      }
      expect(changes(onValueChange).slice(1)).toEqual([['three', 'link-press']])

      await quiet()
      await scrollTo(700)
      expect(current()).toEqual(['two'])
    })

    it('keeps a section the scroll cannot bring to the top', async () => {
      await show(<Doc sections={SHORT_TAIL} />)

      await press('two')
      await scrollTo(SHORT_END)
      await quiet()
      expect(current()).toEqual(['two'])

      await scrollTo(490)
      expect(current()).toEqual(['three'])
    })

    // jsdom has no `checkVisibility`.
    it.skipIf(isJSDOM)('lets go of it once its section is hidden', async () => {
      await show(<Doc />)
      await press('three')
      await scrollTo(1400)
      await quiet()
      expect(current()).toEqual(['three'])

      await act(async () => {
        ;(heading('three').parentElement as HTMLElement).style.display = 'none'
      })
      await laidOut()

      await waitFor(() => expect(current()).toEqual(['four']))
    })

    it('keeps it with no scroll at all, until the reader scrolls', async () => {
      await show(<Doc />)

      await press('three')
      await quiet()
      expect(current()).toEqual(['three'])

      await scrollTo(10)
      expect(current()).toEqual(['one'])
    })

    it.each([
      { name: 'the wheel', event: () => new WheelEvent('wheel', { bubbles: true }) },
      { name: 'a touch', event: () => new Event('touchstart', { bubbles: true }) },
      {
        name: 'a scrolling key',
        event: () => new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true }),
      },
      {
        name: 'a press on the scrollbar',
        event: () => new MouseEvent('pointerdown', { bubbles: true }),
      },
    ])('lets go of it at once for $name while the jump has not ended', async ({ event }) => {
      await show(<Doc />)
      const released = event()
      let held: string[] = []

      await act(async () => {
        const stop = (click: Event) => click.preventDefault()
        window.addEventListener('click', stop, { once: true })
        link('three').click()
        await Promise.resolve()
        held = current()
        scroller().dispatchEvent(released)
      })
      await laidOut()

      expect(held.length).toBe(1)
      expect(current()).toEqual(['one'])
    })

    it('keeps it for the wheel with Ctrl, which zooms', async () => {
      await show(<Doc />)

      await act(async () => {
        window.addEventListener('click', (click) => click.preventDefault(), { once: true })
        link('three').click()
        scroller().dispatchEvent(new WheelEvent('wheel', { bubbles: true, ctrlKey: true }))
      })
      await laidOut()

      expect(current()).toEqual(['three'])
    })

    it.each([
      { name: 'Ctrl', init: { ctrlKey: true }, linkProps: {} },
      { name: 'Meta', init: { metaKey: true }, linkProps: {} },
      { name: 'Shift', init: { shiftKey: true }, linkProps: {} },
      { name: 'Alt', init: { altKey: true }, linkProps: {} },
      { name: 'the middle button', init: { button: 1 }, linkProps: {} },
      { name: 'target="_blank"', init: {}, linkProps: { target: '_blank' } },
      { name: 'download', init: {}, linkProps: { download: '' } },
    ])('leaves a press with $name alone', async ({ init, linkProps }) => {
      await show(<Doc linkProps={linkProps} />)

      await press('three', init)

      expect(current()).toEqual(['one'])
      expect(heading('three')).not.toHaveAttribute('tabindex')
    })

    it('leaves a press the app has prevented alone', async () => {
      await show(<Doc />)
      const prevent = (event: Event) => event.preventDefault()
      document.addEventListener('click', prevent, { capture: true })
      try {
        await press('three')
      } finally {
        document.removeEventListener('click', prevent, { capture: true })
      }

      expect(current()).toEqual(['one'])
      expect(heading('three')).not.toHaveAttribute('tabindex')
    })

    it('does not prevent the click', async () => {
      await show(<Doc />)
      let prevented: boolean | undefined
      const read = (event: Event) => {
        prevented = event.defaultPrevented
        event.preventDefault()
      }
      window.addEventListener('click', read)
      try {
        await follow(link('two'))
      } finally {
        window.removeEventListener('click', read)
      }

      expect(prevented).toBe(false)
    })

    it('leaves the URL and :target to the browser', async () => {
      await show(<Doc />)

      await follow(link('two'))

      expect(window.location.hash).toBe('#two')
      if (!isJSDOM) {
        expect(heading('two').matches(':target')).toBe(true)
      }
    })

    it('reads again after a jump the browser cannot make, inside a shadow root', async () => {
      const shadow = createShadowHost()
      try {
        const { unmount } = await show(<Doc />, { container: shadow.container })

        await follow(shadow.shadowRoot.querySelector('a[href="#three"]')!)
        await quiet()

        await waitFor(() => expect(current(shadow.shadowRoot)).toEqual(['one']))
        unmount()
      } finally {
        shadow.remove()
      }
    })
  })

  describe('prop: focusTarget', () => {
    it('makes the section focusable until it loses focus', async () => {
      await show(<Doc />)
      expect(heading('two')).not.toHaveAttribute('tabindex')

      await press('two')
      expect(heading('two')).toHaveAttribute('tabindex', '-1')
      await act(async () => heading('two').focus())
      await quiet()
      expect(heading('two')).toHaveAttribute('tabindex', '-1')

      await act(async () => heading('two').blur())
      expect(heading('two')).not.toHaveAttribute('tabindex')
    })

    it('takes the tabindex back from a section that got no focus', async () => {
      await show(<Doc />)

      await press('two')
      await quiet()

      expect(heading('two')).not.toHaveAttribute('tabindex')
    })

    it('adds nothing when false', async () => {
      await show(<Doc rootProps={{ focusTarget: false }} />)

      await press('two')

      expect(current()).toEqual(['two'])
      expect(heading('two')).not.toHaveAttribute('tabindex')
    })

    it('keeps the tabindex a section has', async () => {
      await show(<Doc />)
      heading('two').setAttribute('tabindex', '0')

      await press('two')
      await quiet()

      expect(heading('two')).toHaveAttribute('tabindex', '0')
    })

    it.skipIf(isJSDOM).each(['a click', 'Enter'])(
      'puts focus on the section after %s, and the next Tab goes on from it',
      async (input) => {
        await show(<Doc />)
        const user = await userEvent()

        if (input === 'Enter') {
          await act(async () => link('two').focus())
          await real(() => user.keyboard('{Enter}'))
        } else {
          await real(() => user.click(link('two')))
        }

        await waitFor(() => expect(document.activeElement).toBe(heading('two')))
        expect(window.location.hash).toBe('#two')
        await real(() => user.tab())
        expect(document.activeElement).toBe(byTestId('inside-two'))
        expect(heading('two')).not.toHaveAttribute('tabindex')
      },
    )
  })

  describe('the fragment', () => {
    it('keeps its section at the start while the page ends there', async () => {
      window.history.replaceState(null, '', '#two')
      const onValueChange = vi.fn()
      await show(<Doc sections={SHORT_TAIL} rootProps={{ onValueChange }} />)

      await scrollTo(SHORT_END)
      await quiet()

      expect(current()).toEqual(['two'])
      expect(changes(onValueChange)).toEqual([['two', 'initial']])
    })

    it('lets go of its section at the start when the page ends elsewhere', async () => {
      window.history.replaceState(null, '', '#two')
      const onValueChange = vi.fn()
      await show(<Doc sections={SHORT_TAIL} rootProps={{ onValueChange }} />)

      await quiet()

      await waitFor(() => expect(current()).toEqual(['one']))
      expect(changes(onValueChange)).toEqual([
        ['two', 'initial'],
        ['one', 'scroll'],
      ])
    })

    it.each([
      { name: 'follows it once its section mounts', scrolled: false, ends: 'two' },
      { name: 'forgets it once the reader scrolls before that', scrolled: true, ends: 'four' },
    ])('$name', async ({ scrolled, ends }) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      window.history.replaceState(null, '', '#two')
      const ids = SHORT_TAIL.map(({ id }) => id)
      const { setProps } = await show(<Doc ids={ids} sections={[]} />)
      if (scrolled) {
        await dispatch(document.body, new WheelEvent('wheel', { bubbles: true }))
      }

      await setProps({ sections: SHORT_TAIL })
      await scrollTo(SHORT_END)
      await quiet()

      expect(current()).toEqual([ends])
      vi.mocked(console.warn).mockRestore()
    })

    it.each(['hashchange', 'popstate'])(
      'follows it on %s with the reason hash-change',
      async (type) => {
        const onValueChange = vi.fn()
        await show(<Doc sections={SHORT_TAIL} rootProps={{ onValueChange }} />)

        window.history.replaceState(null, '', '#two')
        await dispatch(window, new Event(type))
        await scrollTo(SHORT_END)
        await quiet()

        expect(current()).toEqual(['two'])
        expect(changes(onValueChange).slice(1)).toEqual([['two', 'hash-change']])
      },
    )

    it.skipIf(isJSDOM)('follows the back button', async () => {
      await show(<Page />)
      const user = await userEvent()
      await real(() => user.click(link('two')))
      await quiet()
      // Not a pointer click: that would scroll the Link into view first, and that scroll position
      // is the one the back button restores.
      await act(async () => link('three').click())
      await quiet()
      expect(current()).toEqual(['three'])

      await act(async () => window.history.back())

      await waitFor(() => expect(window.location.hash).toBe('#two'))
      await quiet()
      await waitFor(() => expect(current()).toEqual(['two']))
    })
  })

  /** A Sticky header, the list and the sections, in the page's own scroll. */
  function Page() {
    return (
      <div data-page="">
        <Sticky data-testid="layer" data-layer="">
          Header
        </Sticky>
        <Toc />
        <Sections />
        <div style={{ height: '1200px' }} />
      </div>
    )
  }

  describe.skipIf(isJSDOM)('a smooth scroll of the page under a sticky header', () => {
    const smooth = async () => {
      const onScroll: number[] = []
      const record = () => onScroll.push(window.scrollY)
      window.addEventListener('scroll', record)
      document.documentElement.style.scrollBehavior = 'smooth'
      return {
        positions: onScroll,
        stop() {
          window.removeEventListener('scroll', record)
          document.documentElement.style.scrollBehavior = ''
        },
      }
    }

    function Watched({ onValueChange }: { onValueChange: (...args: any[]) => void }) {
      return (
        <div data-page="">
          <Sticky data-testid="layer" data-layer="">
            Header
          </Sticky>
          <Toc rootProps={{ onValueChange }} />
          <Sections />
          <div style={{ height: '1200px' }} />
        </div>
      )
    }

    it('lands the section below the header and never walks through the Links on the way', async () => {
      const onValueChange = vi.fn()
      await show(<Watched onValueChange={onValueChange} />)
      await waitFor(() =>
        expect(getComputedStyle(document.documentElement).scrollPaddingTop).toBe('60px'),
      )
      const scroll = await smooth()
      try {
        const user = await userEvent()
        await real(() => user.click(link('three')))

        await waitFor(
          () => expect(Math.abs(heading('three').getBoundingClientRect().top - 60)).toBeLessThan(2),
          { timeout: 4000 },
        )
        await quiet()

        expect(scroll.positions.length).toBeGreaterThan(3)
        expect(current()).toEqual(['three'])
        expect(changes(onValueChange).slice(1)).toEqual([['three', 'link-press']])
      } finally {
        scroll.stop()
      }
    })

    it('follows the scroll again when the wheel turns during the jump', async () => {
      const onValueChange = vi.fn()
      await show(<Watched onValueChange={onValueChange} />)
      // Firefox keeps the scroll position of the test before.
      await scrollTo(0, document.documentElement)
      expect(current()).toEqual(['one'])
      const scroll = await smooth()
      try {
        // Once it moves: the `hashchange` of the press would pin the section again before that.
        const moved = new Promise<number>((resolve) => {
          const turn = () => {
            window.dispatchEvent(new WheelEvent('wheel'))
            resolve(window.scrollY)
          }
          window.addEventListener('scroll', turn, { once: true })
        })
        await act(async () => {
          link('three').click()
          await moved
        })
        expect(await moved).toBeGreaterThan(0)
        await realWait(1500)
        await laidOut()

        expect(changes(onValueChange).map(([, reason]) => reason)).toContain('scroll')
      } finally {
        scroll.stop()
      }
    })
  })

  it.skipIf(isJSDOM).each([
    { name: 'follows the scroll when a wheel over a nested pane ends a jump', stops: true },
    { name: 'keeps the section of a jump when a wheel scrolls a nested pane', stops: false },
  ])('$name', async ({ stops }) => {
    await show(<Doc />)
    const pane = document.createElement('div')
    pane.setAttribute('style', 'height: 40px; overflow-y: auto')
    pane.innerHTML = '<div style="height: 200px"></div>'
    heading('one').after(pane)
    scroller().style.scrollBehavior = 'smooth'

    await act(async () => link('three').click())
    await waitFor(() => expect(scroller().scrollTop).toBeGreaterThan(0))
    await act(async () => {
      pane.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 10 }))
      if (stops) {
        scroller().scrollTo({ top: 100, behavior: 'instant' })
      }
    })
    if (!stops) {
      await waitFor(() => expect(scroller().scrollTop).toBe(1400), { timeout: 4000 })
    }
    await quiet()

    await waitFor(() => expect(current()).toEqual([stops ? 'one' : 'three']))
  })

  describe('its own scroll box', () => {
    const boxed = () => show(<Doc rootProps={{ 'data-box': '' }} />)

    it('scrolls itself to keep the current Link in view, and nothing else', async () => {
      await boxed()
      expect(root().scrollTop).toBe(0)

      await scrollTo(END)

      await waitFor(() => expect(root().scrollTop).toBe(60))
      expect(scroller().scrollTop).toBe(END)
      if (!isJSDOM) {
        expect(window.scrollY).toBe(0)
      }

      await scrollTo(0)
      await waitFor(() => expect(root().scrollTop).toBe(0))
    })

    it('stays while the mouse is in it', async () => {
      await boxed()
      const Pointer = window.PointerEvent ?? window.MouseEvent

      await dispatch(root(), new Pointer('pointerenter'))
      await scrollTo(END)
      expect(root().scrollTop).toBe(0)

      await dispatch(root(), new Pointer('pointerleave'))
      await scrollTo(1400)
      await waitFor(() => expect(root().scrollTop).toBeGreaterThan(0))
    })

    it('stays while the focus is in it', async () => {
      await boxed()

      await act(async () => link('one').focus())
      await scrollTo(END)

      expect(current()).toEqual(['four'])
      expect(root().scrollTop).toBe(0)
    })
  })

  describe('server rendering', () => {
    it('marks the Link of defaultValue, and the Item once it is hydrated', async () => {
      const { container, hydrate } = await renderToString(
        <Doc rootProps={{ defaultValue: 'two' }} />,
      )

      const nav = container.querySelector('nav')!
      expect(nav).toHaveAttribute('aria-label', 'On this page')
      expect(current(nav)).toEqual(['two'])
      expect(nav.querySelector('a[href="#two"]')).toHaveAttribute('data-active')
      expect(nav.querySelectorAll('a[data-active]')).toHaveLength(1)

      await hydrate()
      await laidOut()

      await waitFor(() => expect(current()).toEqual(['one']))
      expect(item('one')).toHaveAttribute('data-active')
      expect(item('two')).not.toHaveAttribute('data-active')
    })

    it('marks nothing without a defaultValue', async () => {
      const { container } = await renderToString(<Doc />)

      expect(current(container)).toEqual([])
      expect(container.querySelectorAll('a[href]').length).toBeGreaterThan(0)
      expect(container.querySelectorAll('[data-active]')).toHaveLength(0)
    })
  })
})
