import * as React from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { LinkCard } from '@base-ui/react/link-card'
import { Popover } from '@base-ui/react/popover'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import { realWait, settle, tick, useWarningClock } from '../neutral/timing'
import {
  Card,
  byTestId,
  card,
  click,
  createShadowHost,
  dispatch,
  isWebKit,
  link,
  middleClick,
  opensTabItself,
  pressAcross,
  select,
  text,
  useCleanPage,
  useLinkClicks,
  useOpenSpy,
} from './fixtures'

/**
 * The behavior tests of LinkCard. Upstream has no such part, so this file is the spec: it is written
 * once in the neutral form and runs on every adapter and on the React mirror. The clicks it
 * dispatches are untrusted; the cases with a real pointer and keyboard are at the end and need a
 * browser.
 */
describe('<LinkCard />', () => {
  const { render, renderToString } = createRenderer()
  const clicks = useLinkClicks()
  const open = useOpenSpy()
  useCleanPage()

  /** How often the surface or anything else made the Link act: a click on it, or a new tab. */
  const followed = () => clicks.length + open.mock.calls.length

  describe('markup', () => {
    it('renders a div and an a', async () => {
      await render(<Card />)

      expect(card().tagName).toBe('DIV')
      expect(link().tagName).toBe('A')
    })

    it('gives the parts their slots, and no role or tab stop', async () => {
      await render(<Card />)

      expect(card()).toHaveAttribute('data-slot', 'link-card')
      expect(link()).toHaveAttribute('data-slot', 'link-card-link')
      for (const element of [card(), link()]) {
        expect(element).not.toHaveAttribute('role')
        expect(element).not.toHaveAttribute('tabindex')
      }
    })

    it.each([
      { name: 'li', element: <li />, tag: 'LI' },
      { name: 'article', element: <article />, tag: 'ARTICLE' },
    ])(
      'renders the Root as $name through render, and follows from it',
      async ({ element, tag }) => {
        await render(<Card rootProps={{ render: element }} />)

        expect(card().tagName).toBe(tag)
        expect(card()).toHaveAttribute('data-slot', 'link-card')
        await click(text())
        expect(clicks).toHaveLength(1)
      },
    )

    it('follows from a table row', async () => {
      await render(
        <table>
          <tbody>
            <LinkCard.Root data-testid="card" render={<tr />}>
              <td>
                <LinkCard.Link data-testid="link" href="#post">
                  Title
                </LinkCard.Link>
              </td>
              <td data-testid="text">Cell</td>
            </LinkCard.Root>
          </tbody>
        </table>,
      )

      expect(card().tagName).toBe('TR')
      await click(text())
      expect(clicks).toHaveLength(1)
      expect(clicks[0].target).toBe(link())
    })

    it('keeps the attributes of a Link rendered through render, and follows it', async () => {
      const onClick = vi.fn()
      await render(<Card linkProps={{ render: <a data-routed="" />, onClick }} />)

      expect(link()).toHaveAttribute('data-routed')
      expect(link()).toHaveAttribute('href', '#post')
      expect(link()).toHaveAttribute('data-slot', 'link-card-link')
      await click(text())
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('hands the Root its linked state', async () => {
      await render(
        <Card
          rootProps={{ className: (state: { linked: boolean }) => `linked-${state.linked}` }}
        />,
      )
      await settle()

      expect(card()).toHaveClass('linked-true')
    })
  })

  describe('data-linked', () => {
    it('is present with a Link that has an href', async () => {
      await render(<Card />)
      await settle()

      expect(card()).toHaveAttribute('data-linked')
    })

    it('is absent without a Link', async () => {
      await render(<Card linked={false} />)
      await settle()

      expect(card()).not.toHaveAttribute('data-linked')
    })

    it('follows the href of the Link after mount', async () => {
      const { setProps } = await render(<Card linkProps={{ href: undefined }} />)
      await settle()
      expect(card()).not.toHaveAttribute('data-linked')

      await setProps({ linkProps: { href: '#later' } })
      await waitFor(() => expect(card()).toHaveAttribute('data-linked'))

      await setProps({ linkProps: { href: undefined } })
      await waitFor(() => expect(card()).not.toHaveAttribute('data-linked'))
      await click(text())
      expect(followed()).toBe(0)
    })

    it('goes away with the Link', async () => {
      const { setProps } = await render(<Card />)
      await settle()
      expect(card()).toHaveAttribute('data-linked')

      await setProps({ linked: false })
      await waitFor(() => expect(card()).not.toHaveAttribute('data-linked'))
      await click(text())
      expect(followed()).toBe(0)
    })
  })

  describe('server rendering', () => {
    it('renders the link with its href and no data-linked, then adds it on hydration', async () => {
      const consoleError = vi.spyOn(console, 'error')
      const { container, hydrate } = await renderToString(<Card />)
      const root = () => container.querySelector('[data-slot="link-card"]') as HTMLElement

      expect(container.querySelector('a')).toHaveAttribute('href', '#post')
      expect(root()).not.toHaveAttribute('data-linked')

      await act(async () => {
        await hydrate()
      })
      await waitFor(() => expect(root()).toHaveAttribute('data-linked'))
      expect(consoleError).not.toHaveBeenCalled()
      consoleError.mockRestore()
    })
  })

  describe('a click on the surface', () => {
    it('clicks the Link once', async () => {
      const onClick = vi.fn()
      await render(<Card linkProps={{ onClick }} />)

      await click(text())

      expect(onClick).toHaveBeenCalledTimes(1)
      expect(followed()).toBe(1)
    })

    it('follows the link to its href', async () => {
      await render(<Card />)
      expect(window.location.hash).toBe('')
      const allow = (event: Event) => {
        event.preventDefault = () => {}
      }
      window.addEventListener('click', allow, { capture: true })

      await click(text())
      await waitFor(() => expect(window.location.hash).toBe('#post'))
      window.removeEventListener('click', allow, { capture: true })
    })

    it('leaves a click on the Link itself alone', async () => {
      const onClick = vi.fn()
      await render(<Card linkProps={{ onClick }} />)

      await click(link())

      expect(onClick).toHaveBeenCalledTimes(1)
      expect(followed()).toBe(1)
    })

    it.each([
      { name: 'Ctrl', keys: { ctrlKey: true } },
      { name: 'Cmd', keys: { metaKey: true } },
      { name: 'Shift', keys: { shiftKey: true } },
      { name: 'Alt', keys: { altKey: true } },
    ])('hands $name to the click on the Link', async ({ keys }) => {
      await render(<Card />)

      await click(text(), keys)

      expect(clicks).toHaveLength(1)
      expect(clicks[0]).toMatchObject({
        ctrlKey: false,
        metaKey: false,
        shiftKey: false,
        altKey: false,
        ...keys,
      })
      expect(open.mock.calls).toEqual(
        opensTabItself(keys) ? [[(link() as HTMLAnchorElement).href, '_blank', 'noopener']] : [],
      )
    })

    it('is heard once by an ancestor and by the document, as the click on the Link', async () => {
      const ancestor = vi.fn()
      const onDocument = vi.fn()
      await render(
        <div onClick={(event: React.MouseEvent) => ancestor(event.target)}>
          <Card />
        </div>,
      )
      document.addEventListener('click', onDocument)

      await click(text())
      document.removeEventListener('click', onDocument)

      expect(ancestor.mock.calls).toEqual([[link()]])
      expect(onDocument).toHaveBeenCalledTimes(1)
    })

    it('is heard by a handler on the Root as the press and as the click on the Link', async () => {
      const onRoot = vi.fn()
      const onLink = vi.fn()
      await render(
        <Card
          rootProps={{ onClick: (event: React.MouseEvent) => onRoot(event.target) }}
          linkProps={{ onClick: onLink }}
        />,
      )

      await click(text())

      expect(onRoot).toHaveBeenCalledTimes(2)
      expect(onRoot).toHaveBeenCalledWith(text())
      expect(onRoot).toHaveBeenCalledWith(link())
      expect(onLink).toHaveBeenCalledTimes(1)
    })

    it.skipIf(!isWebKit)('stays on the page for Alt in WebKit', async () => {
      const onClick = vi.fn((event: React.MouseEvent) => event.stopPropagation())
      await render(<Card linkProps={{ onClick }} />)

      await click(text(), { altKey: true })
      await realWait(100)
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(window.location.hash).toBe('')
      expect(open).not.toHaveBeenCalled()

      await click(text())
      await waitFor(() => expect(window.location.hash).toBe('#post'))
    })

    it('is heard once by a handler of an ancestor when the content of the card has its own', async () => {
      const ancestor = vi.fn()
      const content = vi.fn()
      await render(
        <div onClick={(event: React.MouseEvent) => ancestor(event.target)}>
          <Card>
            <span data-testid="content" onClick={content}>
              Views
            </span>
          </Card>
        </div>,
      )

      await click(byTestId('content'))

      expect(content).toHaveBeenCalledTimes(1)
      expect(ancestor.mock.calls).toEqual([[link()]])
    })

    it.each([
      { name: 'no Link', linked: false },
      { name: 'a Link without an href', linked: true },
    ])('reaches an ancestor as itself with $name', async ({ linked }) => {
      const ancestor = vi.fn()
      const onClick = vi.fn()
      await render(
        <div onClick={(event: React.MouseEvent) => ancestor(event.target)}>
          <Card linked={linked} linkProps={{ href: undefined, onClick }} />
        </div>,
      )

      await click(text())

      expect(onClick).not.toHaveBeenCalled()
      expect(ancestor.mock.calls).toEqual([[text()]])
    })

    it('does nothing for another button', async () => {
      await render(<Card />)

      await click(text(), { button: 2 })

      expect(followed()).toBe(0)
    })
  })

  describe('a middle click on the surface', () => {
    it('opens the href in a new tab with noopener, whatever the target of the Link', async () => {
      await render(<Card linkProps={{ target: '_self' }} />)

      await middleClick(text())

      expect(open.mock.calls).toEqual([[(link() as HTMLAnchorElement).href, '_blank', 'noopener']])
      expect(clicks).toHaveLength(0)
    })

    it('adds noreferrer when the rel of the Link has it', async () => {
      await render(<Card linkProps={{ rel: 'nofollow noreferrer' }} />)

      await middleClick(text())

      expect(open.mock.calls[0][2]).toBe('noopener,noreferrer')
    })

    it('does nothing for the other auxiliary buttons', async () => {
      await render(<Card />)

      for (const button of [2, 3, 4]) {
        await dispatch(text(), 'auxclick', { button })
      }

      expect(followed()).toBe(0)
    })

    it('holds the default of the middle mousedown on the surface only', async () => {
      await render(<Card />)

      expect((await dispatch(text(), 'mousedown', { button: 1 })).defaultPrevented).toBe(true)
      expect((await dispatch(text(), 'mousedown', { button: 0 })).defaultPrevented).toBe(false)
      expect((await dispatch(link(), 'mousedown', { button: 1 })).defaultPrevented).toBe(false)
    })
  })

  describe.each([
    { type: 'click', button: 0 },
    { type: 'auxclick', button: 1 },
  ])('a $type that is not followed', ({ type, button }) => {
    const press = (element: EventTarget) => dispatch(element, type, { button })

    it.each([
      {
        name: 'a button',
        control: (
          <button type="button" data-testid="target">
            Save
          </button>
        ),
      },
      {
        name: 'the content of a button',
        control: (
          <button type="button">
            <span data-testid="target">Save</span>
          </button>
        ),
      },
      {
        name: 'a second link',
        control: (
          <a href="#other" data-testid="target">
            Other
          </a>
        ),
      },
      { name: 'a label', control: <label data-testid="target">Label</label> },
      { name: 'an input', control: <input data-testid="target" aria-label="Input" /> },
      {
        name: 'an element with a tabindex',
        control: (
          <span tabIndex={0} data-testid="target">
            Focusable
          </span>
        ),
      },
      {
        name: 'editable content',
        control: (
          <div contentEditable suppressContentEditableWarning data-testid="target">
            Editable
          </div>
        ),
      },
      {
        name: 'a summary',
        control: (
          <details>
            <summary data-testid="target">More</summary>
          </details>
        ),
      },
    ])('on $name inside the card', async ({ control }) => {
      await render(<Card>{control}</Card>)

      await press(byTestId('target'))
      expect(followed()).toBe(0)

      await press(text())
      expect(followed()).toBe(1)
    })

    it('on a control inside a shadow root in the card', async () => {
      await render(
        <Card>
          <span data-testid="host" />
        </Card>,
      )
      const shadow = byTestId('host').attachShadow({ mode: 'open' })
      shadow.innerHTML = '<i>plain</i><button type="button"><b>Save</b></button>'

      await press(shadow.querySelector('b')!)
      expect(followed()).toBe(0)

      await press(shadow.querySelector('i')!)
      expect(followed()).toBe(1)
    })

    it('after a region of the card prevented it', async () => {
      const prevent = (event: React.MouseEvent) => event.preventDefault()
      await render(
        <Card>
          <div data-testid="region" onClick={prevent} onAuxClick={prevent}>
            Chart
          </div>
        </Card>,
      )

      await press(byTestId('region'))
      expect(followed()).toBe(0)

      await press(text())
      expect(followed()).toBe(1)
    })

    it.each([
      { name: 'inside the card', from: 'text', to: 'text' },
      { name: 'from outside into the card', from: 'outside', to: 'text' },
      { name: 'from the card to outside', from: 'text', to: 'outside' },
    ])('while text is selected $name', async ({ from, to }) => {
      await render(
        <div>
          <p data-testid="outside">Text outside the card.</p>
          <Card />
        </div>,
      )
      await select(byTestId(from), byTestId(to))

      await press(text())
      expect(followed()).toBe(0)

      await select(byTestId('outside'))
      await press(text())
      expect(followed()).toBe(1)
    })

    it.each([
      { name: 'goes down on a control and up on the surface', from: 'save', to: 'text' },
      { name: 'goes down on the surface and up on a control', from: 'text', to: 'save' },
      { name: 'goes down on the Link and up on the surface', from: 'link', to: 'text' },
    ])('when the press $name', async ({ from, to }) => {
      await render(
        <Card>
          <button type="button" data-testid="save">
            Save
          </button>
        </Card>,
      )

      await pressAcross(byTestId(from), byTestId(to), card(), { type, button })
      expect(followed()).toBe(0)

      await pressAcross(text(), byTestId('card'), card(), { type, button })
      expect(followed()).toBe(1)
    })

    it('from a popup that is portaled out of the card', async () => {
      await render(
        <Card>
          <Popover.Root open>
            <Popover.Portal>
              <p data-testid="portaled">Portaled text</p>
            </Popover.Portal>
          </Popover.Root>
        </Card>,
      )
      await waitFor(() => expect(screen.queryByTestId('portaled')).not.toBe(null))
      expect(card().contains(byTestId('portaled'))).toBe(false)

      await press(byTestId('portaled'))
      expect(followed()).toBe(0)

      await press(text())
      expect(followed()).toBe(1)
    })

    it('by the outer card when it is on a nested one', async () => {
      await render(
        <Card>
          <Card name="inner-" linkProps={{ href: '#inner' }} />
        </Card>,
      )

      await press(byTestId('inner-text'))

      expect(followed()).toBe(1)
      const target = byTestId('inner-link') as HTMLAnchorElement
      if (type === 'click') {
        expect(clicks[0].target).toBe(target)
      } else {
        expect(open.mock.calls[0][0]).toBe(target.href)
      }
    })

    it('by either card when it is on a nested one with no link', async () => {
      await render(
        <Card>
          <Card name="inner-" linked={false} />
        </Card>,
      )

      await press(byTestId('inner-text'))
      expect(followed()).toBe(0)

      await press(text())
      expect(followed()).toBe(1)
    })
  })

  describe('development warnings', () => {
    useWarningClock()

    it('does not warn for one Link and a plain anchor', async () => {
      await expect(async () => {
        await render(
          <Card>
            <a href="#other">Other</a>
          </Card>,
        )
        await tick(1)
      }).not.toWarnDev()
    })

    it('warns about a second Link and follows the first in document order', async () => {
      await expect(async () => {
        await render(
          <Card>
            <LinkCard.Link data-testid="second" href="#second">
              Second
            </LinkCard.Link>
          </Card>,
        )
        await tick(1)
      }).toWarnDev('more than one Link')

      await click(text())

      expect(clicks).toHaveLength(1)
      expect(clicks[0].target).toBe(link())
    })
  })

  describe.skipIf(isJSDOM)('with a real pointer and keyboard', () => {
    const browser = async () => (await import('vitest/browser')).userEvent

    it('follows a click on the surface once, and a click on the Link once', async () => {
      const user = await browser()
      const onClick = vi.fn()
      await render(<Card linkProps={{ onClick }} />)

      await act(() => user.click(text()))
      expect(onClick).toHaveBeenCalledTimes(1)

      await act(() => user.click(link()))
      expect(onClick).toHaveBeenCalledTimes(2)
    })

    it('opens a tab for a middle click on the surface', async () => {
      const user = await browser()
      await render(<Card />)

      await act(() => user.click(text(), { button: 'middle' } as never))

      await waitFor(() => expect(open).toHaveBeenCalledTimes(1))
      expect(open.mock.calls).toEqual([[(link() as HTMLAnchorElement).href, '_blank', 'noopener']])
    })

    it('does not follow a drag that selects text on the surface', async () => {
      const user = await browser()
      await render(<Card />)

      await act(() =>
        user.dragAndDrop(text(), text(), {
          sourcePosition: { x: 2, y: 8 },
          targetPosition: { x: 120, y: 8 },
        } as never),
      )

      expect(window.getSelection()!.toString()).not.toBe('')
      expect(followed()).toBe(0)
    })

    it('does not follow a click that extends a selection from outside into the card', async () => {
      const user = await browser()
      await render(
        <div>
          <p data-testid="outside">Text outside the card.</p>
          <Card />
        </div>,
      )
      const surfaceClicks = vi.fn()
      card().addEventListener('click', surfaceClicks)

      await act(() => user.click(byTestId('outside'), { position: { x: 2, y: 8 } } as never))
      await act(() =>
        user.click(text(), { position: { x: 120, y: 8 }, modifiers: ['Shift'] } as never),
      )

      expect(window.getSelection()!.toString()).toContain('Text outside')
      expect(surfaceClicks).toHaveBeenCalledTimes(1)
      expect(followed()).toBe(0)
    })

    it('does not follow a drag that selects text in a shadow root inside the card', async () => {
      const user = await browser()
      await render(
        <Card>
          <div data-testid="host" />
        </Card>,
      )
      const shadow = byTestId('host').attachShadow({ mode: 'open' })
      shadow.innerHTML = '<p>Selectable text in a shadow root.</p>'
      const surfaceClicks = vi.fn()
      card().addEventListener('click', surfaceClicks)

      await act(() =>
        user.dragAndDrop(byTestId('host'), byTestId('host'), {
          sourcePosition: { x: 2, y: 8 },
          targetPosition: { x: 120, y: 8 },
        } as never),
      )

      expect(window.getSelection()!.toString()).not.toBe('')
      expect(surfaceClicks).toHaveBeenCalledTimes(1)
      expect(followed()).toBe(0)
    })

    it('does not follow a drag that selects text of a card in a shadow root', async () => {
      const user = await browser()
      const shadow = createShadowHost()
      onTestFinished(shadow.remove)
      await render(<Card />, { container: shadow.container })
      const surface = shadow.shadowRoot.querySelector('p')!
      const surfaceClicks = vi.fn()
      surface.addEventListener('click', surfaceClicks)

      await act(() =>
        user.dragAndDrop(surface, surface, {
          sourcePosition: { x: 2, y: 8 },
          targetPosition: { x: 120, y: 8 },
        } as never),
      )
      expect(window.getSelection()!.toString()).not.toBe('')
      expect(surfaceClicks).toHaveBeenCalledTimes(1)
      expect(followed()).toBe(0)

      window.getSelection()!.removeAllRanges()
      await click(surface)
      expect(followed()).toBe(1)
    })

    it.each([
      { name: 'on a button and up on the surface', from: 'save', to: 'text' },
      { name: 'on the surface and up on a button', from: 'text', to: 'save' },
    ])('does not follow a press that goes down $name', async ({ from, to }) => {
      const user = await browser()
      await render(
        <Card rootProps={{ style: { userSelect: 'none', WebkitUserSelect: 'none' } }}>
          <button type="button" data-testid="save">
            Save
          </button>
        </Card>,
      )
      const surfaceClicks = vi.fn()
      card().addEventListener('click', surfaceClicks)

      await act(() => user.dragAndDrop(byTestId(from), byTestId(to)))
      expect(window.getSelection()!.toString()).toBe('')
      expect(surfaceClicks).toHaveBeenCalledTimes(1)
      expect(followed()).toBe(0)

      await act(() => user.click(text()))
      expect(followed()).toBe(1)
    })

    it('stops at the Link and each control once, never at the Root, and follows on Enter', async () => {
      const user = await browser()
      await render(
        <div>
          <button type="button" data-testid="before">
            Before
          </button>
          <Card>
            <button type="button" data-testid="save">
              Save
            </button>
          </Card>
          <button type="button" data-testid="after">
            After
          </button>
        </div>,
      )
      await act(() => byTestId('before').focus())

      await act(() => user.tab())
      expect(link()).toHaveFocus()
      await act(() => user.keyboard('{Enter}'))
      expect(clicks).toHaveLength(1)

      await act(() => user.tab())
      expect(byTestId('save')).toHaveFocus()
      await act(() => user.tab())
      expect(byTestId('after')).toHaveFocus()
    })
  })
})
