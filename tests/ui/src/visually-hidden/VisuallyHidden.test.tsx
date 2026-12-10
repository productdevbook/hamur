import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import {
  ABSENT,
  DECLARATIONS,
  EXPECTED_STYLE,
  EXPECTED_TEXT,
  Hidden,
  IconButton,
  Labelled,
  MoreLink,
  Placed,
  Pair,
  Row,
  SIZE,
  Scroller,
  Tall,
  Wrapped,
  byTestId,
  hidden,
  ported,
  serialize,
  visuallyHiddenCssText,
  visuallyHiddenStyle,
} from './fixtures'

const ATTRIBUTES = ['role', 'aria-hidden', 'hidden', 'tabindex', 'inert']

describe.skipIf(!ported)('<VisuallyHidden />', () => {
  const { render, renderToString } = createRenderer()

  describe('exports', () => {
    // A render can freeze the object (React did in a run), so this runs before any render.
    it('freezes visuallyHiddenStyle', () => {
      expect(Object.isFrozen(visuallyHiddenStyle)).toBe(true)
    })

    it('exports visuallyHiddenStyle with the values of the decision', () => {
      expect({ ...visuallyHiddenStyle }).toEqual(EXPECTED_STYLE)
      expect(Object.keys(visuallyHiddenStyle)).toEqual(Object.keys(EXPECTED_STYLE))
    })

    it('exports visuallyHiddenCssText as the same declarations', () => {
      expect(typeof visuallyHiddenCssText).toBe('string')
      expect(serialize(visuallyHiddenCssText)).toBe(EXPECTED_TEXT)
    })

    it('gives an element the same style as the part writes, in both forms', async () => {
      await render(
        <div>
          <Hidden>Part</Hidden>
          <span data-testid="object" style={visuallyHiddenStyle} />
        </div>,
      )

      expect(byTestId('object').style.cssText).toBe(hidden().style.cssText)
      expect(serialize(visuallyHiddenCssText)).toBe(hidden().style.cssText)
    })
  })

  describe('markup', () => {
    it('renders a span with its children', async () => {
      await render(<Hidden>Settings</Hidden>)

      expect(hidden().tagName).toBe('SPAN')
      expect(hidden()).toHaveTextContent('Settings')
    })

    it('writes no role, aria-hidden, hidden, tabindex or inert', async () => {
      await render(<Hidden>Settings</Hidden>)

      for (const name of ATTRIBUTES) {
        expect(hidden().hasAttribute(name)).toBe(false)
      }
    })

    it('writes no data attribute of its own but data-slot', async () => {
      await render(<Hidden>Settings</Hidden>)

      expect(
        hidden()
          .getAttributeNames()
          .filter((name) => name.startsWith('data-'))
          .toSorted(),
      ).toEqual(['data-slot', 'data-testid'])
      expect(hidden().getAttribute('data-slot')).toBe('visually-hidden')
    })

    it('passes the app attributes to the element', async () => {
      await render(
        <Hidden id="label-text" aria-describedby="other" data-extra="yes">
          Settings
        </Hidden>,
      )

      expect(hidden()).toHaveAttribute('id', 'label-text')
      expect(hidden()).toHaveAttribute('aria-describedby', 'other')
      expect(hidden()).toHaveAttribute('data-extra', 'yes')
    })

    it('renders a heading through render', async () => {
      await render(<Hidden render={<h2 />}>Related posts</Hidden>)

      expect(hidden().tagName).toBe('H2')
      expect(hidden()).toHaveTextContent('Related posts')
    })

    it('renders a label through render', async () => {
      await render(<Hidden render={<label />}>Email</Hidden>)

      expect(hidden().tagName).toBe('LABEL')
    })

    it('renders an input through render and keeps the style', async () => {
      await render(<Hidden render={<input type="checkbox" />} />)

      expect(hidden().tagName).toBe('INPUT')
      expect(hidden()).toHaveAttribute('type', 'checkbox')
      expect(hidden().style.cssText).toBe(EXPECTED_TEXT)
    })

    it('gives the ref the element', async () => {
      let node: unknown = null
      await render(
        <Hidden
          ref={(element: unknown) => {
            if (element) {
              node = element
            }
          }}
        >
          Settings
        </Hidden>,
      )

      expect(node).toBe(hidden())
    })
  })

  describe('style', () => {
    it('writes the nine declarations of the decision, in order', async () => {
      await render(<Hidden>Settings</Hidden>)

      expect(hidden().style.cssText).toBe(EXPECTED_TEXT)
    })

    it('has each declaration value', async () => {
      await render(<Hidden>Settings</Hidden>)
      const { style } = hidden()

      expect(style.clipPath).toBe('inset(50%)')
      expect(style.overflow).toBe('hidden')
      expect(style.whiteSpace).toBe('nowrap')
      expect(style.width).toBe('1px')
      expect(style.height).toBe('1px')
      expect(style.margin).toBe('-1px')
      expect(style.position).toBe('absolute')
    })

    it.each(ABSENT.map((name) => ({ name })))('writes no $name', async ({ name }) => {
      await render(<Hidden>Settings</Hidden>)

      expect(hidden().style.getPropertyValue(name)).toBe('')
    })

    it('lets the app style override one declaration and keeps the rest', async () => {
      await render(<Hidden style={{ position: 'static' }}>Settings</Hidden>)

      expect(hidden().style.position).toBe('static')
      expect(hidden().style.cssText).toBe(
        serialize(`${DECLARATIONS.join('; ')};`, { position: 'static' }),
      )
    })

    it('adds the app style declarations to the hidden style', async () => {
      await render(<Hidden style={{ color: 'red' }}>Settings</Hidden>)

      expect(hidden().style.color).toBe('red')
      expect(hidden().style.cssText).toBe(
        serialize(`${DECLARATIONS.join('; ')};`, { color: 'red' }),
      )
    })

    it('adds the className', async () => {
      await render(<Hidden className="sr-extra">Settings</Hidden>)

      expect(hidden()).toHaveClass('sr-extra')
      expect(hidden().style.cssText).toBe(EXPECTED_TEXT)
    })

    it('calls the className and style functions with an empty state', async () => {
      const className = vi.fn(() => 'from-function')
      const style = vi.fn(() => ({ color: 'blue' }))
      await render(
        <Hidden className={className} style={style}>
          Settings
        </Hidden>,
      )

      expect(className.mock.calls[0][0]).toEqual({})
      expect(style.mock.calls[0][0]).toEqual({})
      expect(hidden()).toHaveClass('from-function')
      expect(hidden().style.color).toBe('blue')
      expect(hidden().style.position).toBe('absolute')
    })
  })

  describe('accessible names', () => {
    it('names an icon button from the hidden text', async () => {
      await render(<IconButton />)

      expect(screen.getByRole('button', { name: 'Settings' })).toBeVisible()
    })

    it('keeps the hidden words in a link name, after the visible ones', async () => {
      await render(<MoreLink />)

      expect(screen.getByRole('link', { name: /^Read more\s+about cats$/ })).toBeVisible()
    })

    it('names a heading from the hidden text', async () => {
      await render(<Hidden render={<h2 />}>Related posts</Hidden>)

      expect(screen.getByRole('heading', { name: 'Related posts', level: 2 })).toBe(hidden())
    })

    it('labels an input through a label for it', async () => {
      await render(<Labelled />)

      expect(screen.getByRole('textbox', { name: 'Search the docs' })).toBeVisible()
    })

    it('labels an input through a label around it', async () => {
      await render(<Wrapped />)

      expect(screen.getByRole('textbox', { name: 'Email address' })).toBeVisible()
    })

    it('leaves the part itself in the accessibility tree', async () => {
      await render(<Hidden render={<h2 />}>Related posts</Hidden>)

      expect(screen.queryByRole('heading', { name: 'Related posts' })).not.toBe(null)
    })
  })

  describe('focus', () => {
    it('reaches focusable content inside with the Tab key and keeps it hidden', async () => {
      const { user } = await render(<Row />)

      byTestId('before').focus()
      await user.tab()

      expect(document.activeElement).toBe(byTestId('inside'))
      expect(hidden().style.cssText).toBe(EXPECTED_TEXT)

      await user.tab()

      expect(document.activeElement).toBe(byTestId('after'))
    })

    it.skipIf(isJSDOM)(
      'does not scroll the page when a native control inside is focused',
      async () => {
        onTestFinished(() => window.scrollTo(0, 0))
        await render(
          <Tall>
            <Hidden render={<input type="checkbox" />} />
          </Tall>,
        )
        window.scrollTo(0, 1500)
        expect(window.scrollY).toBe(1500)

        hidden().focus()

        expect(document.activeElement).toBe(hidden())
        expect(window.scrollY).toBe(1500)
      },
    )
  })

  describe.skipIf(isJSDOM)('geometry', () => {
    it('is a box of 1 by 1 px', async () => {
      await render(<Hidden>Settings and a long text that does not wrap</Hidden>)
      const box = hidden().getBoundingClientRect()

      expect(box.width).toBe(1)
      expect(box.height).toBe(1)
    })

    it('clips its content with inset(50%)', async () => {
      await render(<Hidden>Settings</Hidden>)

      expect(getComputedStyle(hidden()).clipPath).toBe('inset(50%)')
    })

    it('takes no room in its parent', async () => {
      await render(<Pair />)

      expect(byTestId('with').offsetWidth).toBe(byTestId('plain').offsetWidth)
      expect(byTestId('with').offsetHeight).toBe(byTestId('plain').offsetHeight)
    })

    it('stays at the static position of its text in a left-to-right line', async () => {
      await render(<Placed dir="ltr" />)
      const marker = byTestId('marker').getBoundingClientRect()
      const box = hidden().getBoundingClientRect()

      expect(Math.abs(box.left - marker.left)).toBeLessThanOrEqual(1)
    })

    it('stays at the static position of its text in a right-to-left line', async () => {
      await render(<Placed dir="rtl" />)
      const marker = byTestId('marker').getBoundingClientRect()
      const box = hidden().getBoundingClientRect()

      expect(Math.abs(box.right - marker.right)).toBeLessThanOrEqual(1)
    })
  })

  describe.skipIf(isJSDOM)('scroll containers', () => {
    it.each([
      { scroller: 'ltr', content: 'ltr' },
      { scroller: 'ltr', content: 'rtl' },
      { scroller: 'rtl', content: 'ltr' },
      { scroller: 'rtl', content: 'rtl' },
    ] as const)(
      'does not overflow a positioned $scroller scroller with $content content',
      async ({ scroller, content }) => {
        await render(<Scroller scrollerDirection={scroller} contentDirection={content} />)
        const container = byTestId('scroller')

        expect(container.clientWidth).toBeGreaterThan(0)
        expect(container.scrollWidth).toBe(container.clientWidth)
        expect(container.scrollHeight).toBe(byTestId('content').offsetHeight)
        expect(container.scrollHeight).toBeGreaterThan(SIZE)
      },
    )

    it('is clipped by the positioned scroller, not by the page', async () => {
      await render(<Scroller scrollerDirection="ltr" contentDirection="ltr" />)
      const container = byTestId('scroller')

      expect(container.scrollTop).toBe(0)
      expect(hidden().offsetParent).toBe(container)
    })
  })

  describe('server rendering', () => {
    it('writes the style attribute with the nine declarations on the server', async () => {
      const { container } = await renderToString(<Hidden>Settings</Hidden>)
      const server = container.querySelector('[data-testid="hidden"]') as HTMLElement

      expect(server.tagName).toBe('SPAN')
      expect(server.style.cssText).toBe(EXPECTED_TEXT)
      expect(server).toHaveTextContent('Settings')
    })

    it('hydrates without a warning or an error and keeps the attributes', async () => {
      const { container, hydrate } = await renderToString(<Hidden>Settings</Hidden>)
      const server = container.querySelector('[data-testid="hidden"]') as HTMLElement
      const before = server.getAttributeNames().map((name) => [name, server.getAttribute(name)])

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()

      const after = hidden()
      expect(after.getAttributeNames().map((name) => [name, after.getAttribute(name)])).toEqual(
        before,
      )
      expect(after.style.cssText).toBe(EXPECTED_TEXT)
    })
  })
})
