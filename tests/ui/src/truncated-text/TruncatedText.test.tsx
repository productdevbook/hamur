import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createRenderer, describeConformance, isJSDOM } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import { Dialog } from '@base-ui/react/dialog'
import { Tooltip } from '@base-ui/react/tooltip'
import { reasons, settle, tick, useWarningClock, values } from '../neutral/timing'
import {
  FONT,
  LONG,
  NARROW,
  Parts,
  ResizeStub,
  Rows,
  SHORT,
  Scene,
  Shared,
  TruncatedText,
  WIDE,
  blur,
  copy,
  cut,
  focus,
  hover,
  measured,
  naturalWidth,
  popup,
  ported,
  resize,
  textElement,
  useLayout,
} from './fixtures'

/**
 * The behavior tests of TruncatedText. Upstream has no such part, so this file is the spec: it is
 * written once in the neutral form and runs on every adapter and on the React mirror. jsdom gets
 * the fixtures' layout; what a real layout, pointer or clipboard decides runs in the browsers only.
 */

const before = () => screen.getByTestId('before')
const after = () => screen.getByTestId('after')

const browser = async () => (await import('vitest/browser')).userEvent

const real = (input: () => Promise<unknown>) =>
  act(async () => {
    await input()
  })

const tab = async (user: { tab(): Promise<unknown> }) => {
  if (isJSDOM) await user.tab()
  else {
    const userEvent = await browser()
    await real(() => userEvent.tab())
  }
  await settle()
}

const escape = async (element: Element) => {
  await fireEvent.keyDown(element, { key: 'Escape' })
  await settle()
}

const opened = () => waitFor(() => expect(popup()).not.toBe(null))
const closed = () => waitFor(() => expect(popup()).toBe(null))

/** What assistive technology reads of a middle cut, and the start and end that are seen. */
const read = (element: Element = textElement()) => element.firstElementChild!.textContent
const runsOf = (element: Element = textElement()) => Array.from(element.children[1].children)

async function stayClosed() {
  await measured()
  expect(popup()).toBe(null)
}

describe.skipIf(!ported)('<TruncatedText />', () => {
  const { render, renderToString } = createRenderer()
  useLayout()

  const show = async (element: React.ReactElement) => {
    const result = await render(element)
    await measured()
    return result
  }

  describe('Text', () => {
    describeConformance(<TruncatedText.Text />, () => ({
      refInstanceof: window.HTMLSpanElement,
      render(node) {
        return render(<TruncatedText.Root>{node}</TruncatedText.Root>)
      },
    }))
  })

  describe('Popup', () => {
    describeConformance(<TruncatedText.Popup />, () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(
          <TruncatedText.Root open>
            <TruncatedText.Text>{LONG}</TruncatedText.Text>
            <TruncatedText.Portal keepMounted>
              <TruncatedText.Positioner>{node}</TruncatedText.Positioner>
            </TruncatedText.Portal>
          </TruncatedText.Root>,
        )
      },
    }))
  })

  describe('only when cut', () => {
    it('keeps the whole string, with no tab stop and no tooltip, while it fits', async () => {
      await show(<Scene text={SHORT} />)

      expect(textElement().textContent).toBe(SHORT)
      expect(cut()).toBe(false)
      expect(textElement()).not.toHaveAttribute('tabindex')
      await hover()
      await focus(textElement())
      await stayClosed()
    })

    it('marks a cut Text, adds a tab stop and opens the whole string on hover', async () => {
      await show(<Scene />)

      expect(textElement().textContent).toBe(LONG)
      expect(cut()).toBe(true)
      expect(textElement()).toHaveAttribute('tabindex', '0')
      expect(popup()).toBe(null)

      await hover()
      await opened()

      expect(popup()!.textContent).toBe(LONG)
      expect(textElement()).toHaveAttribute('data-popup-open')
    })

    it('gives no role, name or description, and hides the Popup from assistive technology', async () => {
      await show(<Scene />)
      await hover()
      await opened()

      for (const name of ['role', 'aria-describedby', 'aria-label', 'title']) {
        expect(textElement()).not.toHaveAttribute(name)
      }
      expect(popup()).toHaveAttribute('aria-hidden', 'true')
      expect(popup()).not.toHaveAttribute('role')
    })

    it('renders the children of a Popup that has its own', async () => {
      await show(<Scene popupProps={{ children: 'Own content' }} />)
      await hover()
      await opened()

      expect(popup()!.textContent).toBe('Own content')
    })

    it('follows the box as it grows and shrinks', async () => {
      await show(<Scene />)

      await resize(WIDE)
      expect(cut()).toBe(false)
      expect(textElement()).not.toHaveAttribute('tabindex')

      await resize(NARROW)
      expect(cut()).toBe(true)
      expect(textElement()).toHaveAttribute('tabindex', '0')
    })

    it('measures a changed string, and shows the new one', async () => {
      const { setProps } = await show(<Scene text={SHORT} width={200} />)
      expect(cut()).toBe(false)

      await setProps({ text: LONG })
      await measured()
      expect(cut()).toBe(true)

      await hover()
      await opened()
      expect(popup()!.textContent).toBe(LONG)
    })

    it('measures a box that was hidden once it shows', async () => {
      await show(<Scene width={0} />)
      expect(cut()).toBe(false)

      await resize(NARROW)

      expect(cut()).toBe(true)
    })

    it('closes an open tooltip once the text fits', async () => {
      await show(<Scene />)
      await hover()
      await opened()

      await resize(WIDE)

      await closed()
      expect(textElement()).not.toHaveAttribute('data-popup-open')
    })

    it('keeps the focused element focusable when it stops being cut, until blur', async () => {
      await show(<Scene />)
      await focus(textElement())

      await resize(WIDE)

      expect(cut()).toBe(false)
      expect(document.activeElement).toBe(textElement())
      expect(textElement()).toHaveAttribute('tabindex', '0')

      await blur(textElement())
      await waitFor(() => expect(textElement()).not.toHaveAttribute('tabindex'))
    })

    it('observes every Text with one observer and renders no popup until one is used', async () => {
      await show(<Rows texts={Array.from({ length: 30 }, (_, index) => `${index} ${LONG}`)} />)
      const rows = Array.from({ length: 30 }, (_, index) => screen.getByTestId(`row-${index}`))

      expect(rows.map((row) => cut(row))).toEqual(rows.map(() => true))
      expect(popup()).toBe(null)
      if (isJSDOM) {
        expect(
          ResizeStub.made.filter((observer) => rows.some((row) => observer.observed.has(row))),
        ).toHaveLength(1)
      }
    })
  })

  describe('keyboard', () => {
    it('opens on focus by Tab and closes on Escape, keeping focus', async () => {
      const { user } = await show(<Scene />)
      await focus(before())

      await tab(user)

      expect(document.activeElement).toBe(textElement())
      await opened()

      await escape(textElement())
      await closed()
      expect(document.activeElement).toBe(textElement())
    })

    it('closes when focus leaves', async () => {
      const { user } = await show(<Scene />)
      await focus(before())
      await tab(user)
      await opened()

      await tab(user)

      expect(document.activeElement).toBe(after())
      await closed()
    })

    it.each([
      {
        name: 'a link around it',
        wrap: (node: any) => (
          <a data-testid="owner" href="#file">
            {node}
          </a>
        ),
      },
      {
        name: 'a grid cell around it',
        wrap: (node: any) => (
          <div role="grid">
            <div role="row">
              <div data-testid="owner" role="gridcell" tabIndex={0}>
                {node}
              </div>
            </div>
          </div>
        ),
      },
    ])('adds no tab stop inside $name, and opens from its focus', async ({ wrap }) => {
      const { user } = await show(<Scene wrap={wrap} />)
      const owner = screen.getByTestId('owner')
      expect(cut()).toBe(true)
      expect(textElement()).not.toHaveAttribute('tabindex')
      await focus(before())

      await tab(user)
      expect(document.activeElement).toBe(owner)
      await opened()

      await escape(owner)
      await closed()

      await tab(user)
      expect(document.activeElement).toBe(after())
    })

    it('shows every cut string in one tooltip on the focus of a link around several', async () => {
      const onOpenChange = vi.fn()
      const other = 'another/long/path/to/a/file.json'
      const { user } = await show(<Shared texts={[LONG, other]} onOpenChange={onOpenChange} />)
      const owner = screen.getByTestId('owner')
      expect(cut(screen.getByTestId('text-0'))).toBe(true)
      expect(cut(screen.getByTestId('text-1'))).toBe(true)
      expect(owner.querySelector('[tabindex]')).toBe(null)
      await focus(before())

      await tab(user)

      expect(document.activeElement).toBe(owner)
      await waitFor(() => expect(screen.queryByTestId('popup-0')).not.toBe(null))
      expect(screen.getByTestId('popup-0').textContent).toBe(`${LONG} · ${other}`)
      expect(screen.queryByTestId('popup-1')).toBe(null)
      expect(onOpenChange.mock.calls.map(([index, open]) => [index, open])).toEqual([[0, true]])

      await escape(owner)
      await waitFor(() => expect(screen.queryByTestId('popup-0')).toBe(null))
      await hover(screen.getByTestId('text-1'))
      await waitFor(() => expect(screen.queryByTestId('popup-1')).not.toBe(null))
      expect(screen.getByTestId('popup-1').textContent).toBe(other)
    })

    it('follows the strings of a focused link around several', async () => {
      const other = 'another/long/path/to/a/file.json'
      const changed = 'a/third/long/path/to/some/data.csv'
      const { user, setProps } = await show(<Shared texts={[LONG, other]} />)
      await focus(before())
      await tab(user)
      await waitFor(() => expect(screen.queryByTestId('popup-0')).not.toBe(null))

      await setProps({ texts: [LONG, changed] })
      await measured()
      expect(screen.getByTestId('popup-0').textContent).toBe(`${LONG} · ${changed}`)

      await resize(WIDE, screen.getByTestId('box-0'))
      await waitFor(() => expect(screen.queryByTestId('popup-0')).toBe(null))
      expect(document.activeElement).toBe(screen.getByTestId('owner'))
      expect(screen.getByTestId('popup-1').textContent).toBe(changed)
    })

    it('adds no tab stop to a Text rendered as a link, and opens from its focus', async () => {
      const { user } = await show(<Scene textProps={{ render: <a href="#file" /> }} />)
      expect(textElement().tagName).toBe('A')
      expect(cut()).toBe(true)
      expect(textElement()).not.toHaveAttribute('tabindex')
      await focus(before())

      await tab(user)

      expect(document.activeElement).toBe(textElement())
      await opened()
    })

    it('adds no tab stop inside a Link Card', async () => {
      await show(<Scene wrap={(node) => <div data-slot="link-card">{node}</div>} />)

      expect(cut()).toBe(true)
      expect(textElement()).not.toHaveAttribute('tabindex')
    })

    it('adds no tab stop with focusable false, and still opens on hover', async () => {
      await show(<Scene rootProps={{ focusable: false }} />)

      expect(cut()).toBe(true)
      expect(textElement()).not.toHaveAttribute('tabindex')
      await hover()
      await opened()
    })

    it('closes only the tooltip on Escape inside a Dialog', async () => {
      await show(
        <Dialog.Root defaultOpen modal={false}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="dialog">
              <div data-box={NARROW} style={{ width: NARROW, font: FONT }}>
                <Parts />
              </div>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>,
      )
      await focus(textElement())
      await opened()

      await escape(textElement())

      await closed()
      expect(screen.queryByTestId('dialog')).not.toBe(null)
    })
  })

  describe('props', () => {
    it('does not open and adds no tab stop while disabled, and still marks the cut', async () => {
      await show(<Scene rootProps={{ disabled: true }} />)

      expect(cut()).toBe(true)
      expect(textElement()).not.toHaveAttribute('tabindex')
      await hover()
      await stayClosed()
    })

    it('reports each change of the cut once, with its reason', async () => {
      const onTruncatedChange = vi.fn()
      await show(<Scene rootProps={{ onTruncatedChange }} />)

      await resize(NARROW + 10)
      await resize(WIDE)
      await resize(NARROW)

      expect(values(onTruncatedChange)).toEqual([true, false, true])
      expect(reasons(onTruncatedChange)).toEqual([
        'initial',
        'container-resize',
        'container-resize',
      ])
    })

    it('reports nothing for text that fits', async () => {
      const onTruncatedChange = vi.fn()
      await show(<Scene text={SHORT} rootProps={{ onTruncatedChange }} />)

      expect(onTruncatedChange).toHaveBeenCalledTimes(0)
    })

    it('reports open changes with their reason', async () => {
      const onOpenChange = vi.fn()
      await show(<Scene rootProps={{ onOpenChange }} />)

      await focus(textElement())
      await opened()
      await escape(textElement())
      await closed()

      expect(values(onOpenChange)).toEqual([true, false])
      expect(reasons(onOpenChange)).toEqual(['trigger-focus', 'escape-key'])
    })

    it.each([{ name: 'open' }, { name: 'defaultOpen' }])(
      'shows an initial `$name` only once the text is cut, and reports no change',
      async ({ name }) => {
        const onOpenChange = vi.fn()
        await show(<Scene rootProps={{ [name]: true, onOpenChange }} />)

        await opened()
        expect(onOpenChange).toHaveBeenCalledTimes(0)
      },
    )

    it('never opens for `open` on text that fits', async () => {
      await show(<Scene text={SHORT} rootProps={{ open: true }} />)

      await stayClosed()
    })

    it('follows a controlled `open`', async () => {
      const { setProps } = await show(<Scene rootProps={{ open: false }} />)
      await hover()
      await stayClosed()

      await setProps({ rootProps: { open: true } })
      await opened()

      await setProps({ rootProps: { open: false } })
      await closed()
    })

    it('closes through `actionsRef`', async () => {
      const actionsRef = { current: null as null | { close(): void } }
      await show(<Scene rootProps={{ actionsRef }} />)
      await hover()
      await opened()

      await act(async () => {
        actionsRef.current!.close()
      })

      await closed()
    })

    it.each([
      { name: 'by default', textProps: {}, stays: false },
      { name: 'with closeOnClick false', textProps: { closeOnClick: false }, stays: true },
    ])('closes on a click $name: $stays stays open', async ({ textProps, stays }) => {
      await show(<Scene textProps={textProps} />)
      await hover()
      await opened()

      await fireEvent.pointerDown(textElement(), { pointerType: 'mouse' })
      await fireEvent.click(textElement(), { detail: 1 })
      await measured()

      expect(popup() !== null).toBe(stays)
    })

    it.each([
      { name: 'its default', props: { delay: undefined }, provider: undefined, wait: 600 },
      { name: 'its `delay`', props: { delay: 100 }, provider: undefined, wait: 100 },
      { name: "the Provider's delay", props: { delay: undefined }, provider: 250, wait: 250 },
    ])('opens on hover after $name', async ({ props, provider, wait }) => {
      const scene = <Scene textProps={props} />
      await show(
        provider === undefined ? (
          scene
        ) : (
          <Tooltip.Provider delay={provider}>{scene}</Tooltip.Provider>
        ),
      )
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      try {
        await hover()
        await tick(wait - 1)
        expect(popup()).toBe(null)

        await tick(1)
        expect(popup()).not.toBe(null)
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('lines', () => {
    it.skipIf(isJSDOM).each([
      { words: 2, truncated: false },
      { words: 40, truncated: true },
    ])('clamps $words words to two lines, cut: $truncated', async ({ words, truncated }) => {
      await show(
        <Scene text={'gypsy '.repeat(words).trim()} width={200} rootProps={{ lines: 2 }} />,
      )

      expect(cut()).toBe(truncated)
      expect(textElement().getBoundingClientRect().height).toBeLessThanOrEqual(2 * 24 + 1)
    })
  })

  describe('truncate="middle"', () => {
    const middle = { truncate: 'middle' }
    const runs = () => runsOf().map((run) => run.textContent)

    it('renders the start and the last eight characters as two runs of the whole string', async () => {
      await show(<Scene rootProps={middle} />)

      expect(runs()).toEqual([LONG.slice(0, -8), LONG.slice(-8)])
      expect(read()).toBe(LONG)
      expect(textElement()).toHaveAttribute('dir', 'auto')
      expect(cut()).toBe(true)
    })

    it('reads a string child without the `text` prop', async () => {
      await show(<Scene rootProps={middle} textProp={false} />)

      expect(runs()).toEqual([LONG.slice(0, -8), LONG.slice(-8)])
    })

    it('follows `endLength` and a new string', async () => {
      const { setProps } = await show(<Scene rootProps={{ ...middle, endLength: 4 }} />)
      expect(runs()).toEqual([LONG.slice(0, -4), '.tsx'])

      await setProps({ text: 'another/long/path/to/a/file.json' })
      await measured()

      expect(runs()).toEqual(['another/long/path/to/a/file.', 'json'])
      expect(read()).toBe('another/long/path/to/a/file.json')
    })

    it('splits between graphemes, not inside an emoji or a combining mark', async () => {
      const family = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}'
      const accented = 'e\u0301'
      const text = `a long enough name ${family}${accented}`
      await show(<Scene text={text} rootProps={{ ...middle, endLength: 2 }} />)

      expect(runs()).toEqual(['a long enough name ', family + accented])
    })

    it('is not cut while the start fits', async () => {
      await show(<Scene rootProps={middle} width={WIDE} />)

      expect(cut()).toBe(false)
      expect(textElement()).not.toHaveAttribute('tabindex')
    })

    it('shows the whole string in the Popup', async () => {
      await show(<Scene rootProps={middle} />)
      await hover()
      await opened()

      expect(popup()!.textContent).toBe(LONG)
    })

    it('gives a link around it the whole string as its name, with no space at the split', async () => {
      await show(
        <Scene
          rootProps={middle}
          wrap={(node) => (
            <a data-testid="owner" href="#file">
              {node}
            </a>
          )}
        />,
      )

      expect(screen.getByTestId('owner')).toHaveAccessibleName(LONG)
      expect(runsOf()[0].closest('[aria-hidden="true"]')).not.toBe(null)
    })

    it('copies the whole string for a selection of the Text', async () => {
      await show(<Scene rootProps={middle} />)
      getSelection()!.selectAllChildren(textElement())

      expect(await copy(runsOf()[0])).toEqual({ text: LONG, prevented: true })
      getSelection()!.removeAllRanges()
    })

    it('copies the selected part across the two runs', async () => {
      await show(<Scene rootProps={middle} />)
      const [start, end] = runsOf().map((run) => run.firstChild!)
      getSelection()!.setBaseAndExtent(start, 9, end, 4)

      expect((await copy(runsOf()[0])).text).toBe(LONG.slice(9, -4))
      getSelection()!.removeAllRanges()
    })

    it('leaves a selection that reaches other text to the browser', async () => {
      await show(<Scene rootProps={middle} />)
      getSelection()!.setBaseAndExtent(
        runsOf()[0].firstChild!,
        0,
        after(),
        after().childNodes.length,
      )

      expect((await copy(runsOf()[0])).prevented).toBe(false)
      getSelection()!.removeAllRanges()
    })

    describe('warnings', () => {
      useWarningClock()

      it('cuts at the end and warns when the Text has no string', async () => {
        await expect(async () => {
          await render(
            <Scene rootProps={middle} textProp={false}>
              <b>{LONG}</b>
            </Scene>,
          )
          await tick(1)
        }).toWarnDev('needs a string')

        expect(textElement().querySelector('b')).not.toBe(null)
        expect(textElement().style.textOverflow).toBe('ellipsis')
      })

      it('warns that `lines` has no effect', async () => {
        await expect(async () => {
          await render(<Scene rootProps={{ ...middle, lines: 3 }} />)
          await tick(1)
        }).toWarnDev('`lines` has no effect')
      })
    })
  })

  describe.skipIf(isJSDOM)('with a real layout', () => {
    it.each([
      { delta: -0.5, truncated: true },
      { delta: 0.4, truncated: false },
    ])('is cut: $truncated in a box $delta px off its width', async ({ delta, truncated }) => {
      await show(<Scene width={naturalWidth(LONG) + delta} />)

      expect(cut()).toBe(truncated)
    })

    it.each([
      { name: 'zoomed', boxStyle: { zoom: 0.9 } },
      { name: 'scaled', boxStyle: { transform: 'scale(0.7)' } },
    ])('tells a cut from a fit in a $name box', async ({ boxStyle }) => {
      const width = naturalWidth(LONG)
      await show(<Scene width={width + 2} boxStyle={boxStyle} />)
      expect(cut()).toBe(false)

      await resize(width - 20)

      expect(cut()).toBe(true)
    })

    it('measures again when a font loads', async () => {
      await show(<Scene width={naturalWidth(LONG) + 5} />)
      expect(cut()).toBe(false)

      screen.getByTestId('box').style.letterSpacing = '0.12em'
      await act(async () => {
        document.fonts.dispatchEvent(new Event('loadingdone'))
      })

      await waitFor(() => expect(cut()).toBe(true))
    })

    it('finds a cut made by text spacing on the next hover', async () => {
      await show(<Scene width={naturalWidth(LONG) + 5} />)
      expect(cut()).toBe(false)
      screen.getByTestId('box').style.letterSpacing = '0.12em'

      await hover()

      await opened()
      expect(cut()).toBe(true)
    })

    it('finds a cut made by text spacing on the focus of a link around it', async () => {
      const { user } = await show(
        <Scene
          width={naturalWidth(LONG) + 5}
          wrap={(node) => (
            <a data-testid="owner" href="#file">
              {node}
            </a>
          )}
        />,
      )
      expect(cut()).toBe(false)
      screen.getByTestId('box').style.letterSpacing = '0.12em'
      await focus(before())

      await tab(user)

      expect(document.activeElement).toBe(screen.getByTestId('owner'))
      await opened()
      expect(cut()).toBe(true)
    })

    it('keeps the end of a middle cut inside the box, after its start', async () => {
      await show(<Scene width={200} rootProps={{ truncate: 'middle' }} />)

      const outer = textElement().getBoundingClientRect()
      const [start, end] = runsOf().map((run) => run.getBoundingClientRect())
      expect(end.right).toBeLessThanOrEqual(outer.right + 0.5)
      expect(start.right).toBeLessThanOrEqual(end.left + 0.5)
    })

    it.each([
      { name: 'right to left', text: 'שלום עולם זה טקסט ארוך מאוד לבדיקה' },
      { name: 'mixed', text: 'שלום עולם report טקסט ארוך מאוד לבדיקה' },
    ])('lays a $name text out from the right in a left-to-right page', async ({ text }) => {
      await show(<Scene text={text} width={120} rootProps={{ truncate: 'middle' }} />)

      const [start, end] = runsOf().map((run) => run.getBoundingClientRect())
      expect(start.left).toBeGreaterThanOrEqual(end.right - 0.5)
    })

    it('opens under a real pointer and stays open over the Popup', async () => {
      const userEvent = await browser()
      await show(
        <div>
          <Scene />
          <button type="button" data-testid="away" style={{ marginTop: 200 }}>
            Away
          </button>
        </div>,
      )

      await real(() => userEvent.hover(textElement()))
      await opened()
      await real(() => userEvent.hover(popup()!))
      await measured()

      expect(popup()).not.toBe(null)
      await real(() => userEvent.click(popup()!))
      await measured()
      expect(popup()!.textContent).toBe(LONG)

      await real(() => userEvent.hover(screen.getByTestId('away')))
      await closed()
    })

    it('opens no tooltip under a real pointer while the text fits', async () => {
      const userEvent = await browser()
      await show(<Scene text={SHORT} />)

      await real(() => userEvent.hover(textElement()))

      await stayClosed()
    })

    describe('copy with real input', () => {
      const TEXT = 'alpha bravo charlie delta echo foxtrot golf hotel india.pdf'

      function Copy({ truncate }: { truncate: string }) {
        return (
          <div>
            <Scene text={TEXT} width={240} rootProps={{ truncate, disabled: true }} />
            <textarea data-testid="paste" />
          </div>
        )
      }

      async function pasted() {
        const userEvent = await browser()
        const target = screen.getByTestId('paste') as HTMLTextAreaElement
        await real(() => userEvent.copy())
        await real(() => userEvent.click(target))
        await real(() => userEvent.paste())
        return target.value
      }

      it.each(['end', 'middle'])(
        'copies the word of a double click, cut at the %s',
        async (truncate) => {
          const userEvent = await browser()
          await show(<Copy truncate={truncate} />)

          await real(() => userEvent.dblClick(textElement(), { position: { x: 12, y: 10 } }))

          expect((await pasted()).trim()).toBe('alpha')
        },
      )

      it.each(['end', 'middle'])(
        'copies the whole string on a triple click, cut at the %s',
        async (truncate) => {
          const userEvent = await browser()
          await show(<Copy truncate={truncate} />)

          await real(() => userEvent.tripleClick(textElement(), { position: { x: 12, y: 10 } }))

          expect((await pasted()).trim()).toBe(TEXT)
        },
      )

      it.each(['end', 'middle'])(
        'copies from the first character on a drag across it, cut at the %s',
        async (truncate) => {
          const userEvent = await browser()
          await show(<Copy truncate={truncate} />)

          await real(() =>
            userEvent.dragAndDrop(textElement(), textElement(), {
              sourcePosition: { x: 1, y: 10 },
              targetPosition: { x: 239, y: 10 },
            }),
          )

          const value = await pasted()
          if (truncate === 'middle') expect(value).toBe(TEXT)
          else {
            expect(value.length).toBeGreaterThan(10)
            expect(TEXT.startsWith(value.trimEnd())).toBe(true)
          }
        },
      )

      it.each(['end', 'middle'])(
        'copies the string once and unbroken with the text around it, cut at the %s',
        async (truncate) => {
          await show(
            <div>
              <Scene text={TEXT} width={240} rootProps={{ truncate, disabled: true }} />
              <p data-testid="next">next</p>
              <textarea data-testid="paste" />
            </div>,
          )
          const next = screen.getByTestId('next')
          getSelection()!.setBaseAndExtent(before(), 0, next, next.childNodes.length)

          const value = await pasted()

          expect(value.split(TEXT)).toHaveLength(2)
          expect(value.replace(TEXT, '')).not.toContain('india.pdf')
          expect(value.trim().endsWith('next')).toBe(true)
        },
      )

      it('copies both rows of a selection that spans them', async () => {
        const second = 'juliett kilo lima mike november oscar papa quebec.txt'
        await show(
          <div>
            <Rows texts={[TEXT, second]} width={240} rootProps={{ truncate: 'middle' }} />
            <textarea data-testid="paste" />
          </div>,
        )
        const start = runsOf(screen.getByTestId('row-0'))[0].firstChild!
        const end = runsOf(screen.getByTestId('row-1'))[1].firstChild!
        getSelection()!.setBaseAndExtent(start, 0, end, end.textContent!.length)

        const lines = (await pasted()).split('\n').filter(Boolean)

        expect(lines).toEqual([TEXT, second])
      })
    })
  })

  describe('server rendering', () => {
    it.each([
      { truncate: 'end', runs: [LONG] },
      { truncate: 'middle', runs: [LONG, LONG.slice(0, -8), LONG.slice(-8), LONG.slice(-8)] },
    ])(
      'renders the whole string with its cut styles and no tab stop ($truncate)',
      async ({ truncate, runs }) => {
        const { container } = await renderToString(
          <Scene rootProps={{ truncate, defaultOpen: true }} />,
        )

        const text = container.querySelector('[data-testid="text"]') as HTMLElement
        const leaves = [text, ...Array.from(text.querySelectorAll('*'))].filter(
          (element) => !element.children.length,
        )
        expect(leaves.map((leaf) => leaf.textContent)).toEqual(runs)
        expect(text.getAttribute('style')).toMatch(/overflow:\s*hidden/)
        expect(text).not.toHaveAttribute('tabindex')
        expect(text).not.toHaveAttribute('data-truncated')
      },
    )

    it.each(['end', 'middle'])(
      'hydrates with no mismatch and then measures (%s)',
      async (truncate) => {
        const error = vi.spyOn(console, 'error')
        const warn = vi.spyOn(console, 'warn')
        const { hydrate } = await renderToString(<Scene rootProps={{ truncate }} />)

        await hydrate()
        await measured()

        expect(error).toHaveBeenCalledTimes(0)
        expect(warn).toHaveBeenCalledTimes(0)
        expect(truncate === 'middle' ? read() : textElement().textContent).toBe(LONG)
        expect(cut()).toBe(true)
        await hover()
        await opened()
      },
    )

    it('hydrates with no mismatch in a browser that splits by code point', async () => {
      const error = vi.spyOn(console, 'error')
      const warn = vi.spyOn(console, 'warn')
      const start = 'a long enough name '
      const { hydrate } = await renderToString(
        <Scene text={`${start}e\u0301`} rootProps={{ truncate: 'middle', endLength: 1 }} />,
      )
      vi.spyOn(Intl.Segmenter.prototype, 'segment').mockImplementation(
        (text) => Array.from(text, (segment) => ({ segment })) as never,
      )

      await hydrate()
      await measured()

      expect(error).toHaveBeenCalledTimes(0)
      expect(warn).toHaveBeenCalledTimes(0)
      expect(read()).toBe(`${start}e\u0301`)
      expect(
        runsOf()
          .map((run) => run.textContent)
          .join(''),
      ).toBe(read())
    })
  })
})
