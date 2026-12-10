import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { createRenderer, firePointer, isJSDOM } from '#test-utils'
import { act } from '@mui/internal-test-utils'
import {
  Bare,
  DECLARATIONS,
  Frame,
  HIDDEN_TEXT,
  Late,
  Page,
  Scrolling,
  SkipNavLink,
  Two,
  byTestId,
  clickOutcome,
  createShadowHost,
  link,
  main,
  ported,
  resetHash,
  serialize,
  supportsFocusVisibleOption,
  useScrollIntoViewSpy,
} from './fixtures'

const ATTRIBUTES = ['role', 'aria-hidden', 'hidden', 'tabindex', 'inert']
const HIDDEN_PROPERTIES = [
  'clip-path',
  'overflow',
  'white-space',
  'border',
  'padding',
  'width',
  'height',
  'margin',
  'position',
]

function watchNavigation() {
  const onHashChange = vi.fn()
  window.addEventListener('hashchange', onHashChange)
  onTestFinished(() => window.removeEventListener('hashchange', onHashChange))
  return { href: window.location.href, length: window.history.length, onHashChange }
}

async function expectNotNavigated(before: ReturnType<typeof watchNavigation>) {
  // A hash change is queued as a task.
  await act(async () => {})
  expect(window.location.href).toBe(before.href)
  expect(window.history.length).toBe(before.length)
  expect(before.onHashChange).not.toHaveBeenCalled()
}

const revealed = () => link().hasAttribute('data-revealed')

const press = () =>
  firePointer.down(link(), { timeStamp: 1, pointerType: 'mouse', button: 0, buttons: 1 })

async function release(type: 'pointerup' | 'pointercancel') {
  await act(async () => {
    document.body.dispatchEvent(new Event(type, { bubbles: true }))
  })
}

describe.skipIf(!ported)('<SkipNavLink />', () => {
  const { render, renderToString } = createRenderer()
  const scrollIntoView = useScrollIntoViewSpy()

  afterEach(resetHash)

  describe('markup', () => {
    it('renders an a with its children and the href of the default target', async () => {
      await render(<Page />)

      expect(link().tagName).toBe('A')
      expect(link()).toHaveTextContent('Skip to main content')
      expect(link().getAttribute('href')).toBe('#main-content')
    })

    it('points the href at targetId', async () => {
      await render(<Page linkProps={{ targetId: 'content' }} />)

      expect(link().getAttribute('href')).toBe('#content')
    })

    it('replaces an href the app passes', async () => {
      await render(<Page linkProps={{ href: '/elsewhere' }} />)

      expect(link().getAttribute('href')).toBe('#main-content')
    })

    it('writes no role, aria-hidden, hidden, tabindex or inert', async () => {
      await render(<Page />)

      for (const name of ATTRIBUTES) {
        expect(link().hasAttribute(name)).toBe(false)
      }
    })

    it('writes no aria attribute of its own', async () => {
      await render(<Page />)

      expect(
        link()
          .getAttributeNames()
          .filter((name) => name.startsWith('aria-')),
      ).toEqual([])
    })

    it('writes no data attribute of its own but data-slot while hidden', async () => {
      await render(<Page />)

      expect(
        link()
          .getAttributeNames()
          .filter((name) => name.startsWith('data-'))
          .toSorted(),
      ).toEqual(['data-slot', 'data-testid'])
      expect(link().getAttribute('data-slot')).toBe('skip-nav-link')
    })

    it('passes the app attributes to the element', async () => {
      await render(
        <Page linkProps={{ id: 'skip-link', 'aria-describedby': 'other', 'data-extra': 'yes' }} />,
      )

      expect(link()).toHaveAttribute('id', 'skip-link')
      expect(link()).toHaveAttribute('aria-describedby', 'other')
      expect(link()).toHaveAttribute('data-extra', 'yes')
    })

    it('renders another link element through render and keeps the href and the style', async () => {
      await render(<Page linkProps={{ render: <a className="styled" /> }} />)

      expect(link().tagName).toBe('A')
      expect(link()).toHaveClass('styled')
      expect(link().getAttribute('href')).toBe('#main-content')
      expect(link().style.cssText).toBe(HIDDEN_TEXT)
    })

    it('gives the ref the element', async () => {
      let node: unknown = null
      await render(
        <SkipNavLink
          data-testid="skip"
          ref={(element: unknown) => {
            if (element) {
              node = element
            }
          }}
        >
          Skip
        </SkipNavLink>,
      )

      expect(node).toBe(link())
    })
  })

  describe('hidden style', () => {
    it('writes the nine hidden declarations, in order, before it is revealed', async () => {
      await render(<Page />)

      expect(link().style.cssText).toBe(HIDDEN_TEXT)
    })

    it('adds the app style after the hidden declarations', async () => {
      await render(<Page linkProps={{ style: { color: 'red' } }} />)

      expect(link().style.cssText).toBe(serialize(`${DECLARATIONS.join('; ')};`, { color: 'red' }))
    })

    it('lets the app style override one declaration and keeps the rest', async () => {
      await render(<Page linkProps={{ style: { position: 'static' } }} />)

      expect(link().style.cssText).toBe(
        serialize(`${DECLARATIONS.join('; ')};`, { position: 'static' }),
      )
    })

    it('adds the className', async () => {
      await render(<Page linkProps={{ className: 'skip-extra' }} />)

      expect(link()).toHaveClass('skip-extra')
      expect(link().style.cssText).toBe(HIDDEN_TEXT)
    })

    it('calls the className and style functions with revealed false', async () => {
      const className = vi.fn((state: { revealed: boolean }) =>
        state.revealed ? 'is-revealed' : 'is-hidden',
      )
      const style = vi.fn(() => ({ color: 'blue' }))
      await render(<Page linkProps={{ className, style }} />)

      expect(className.mock.calls.at(-1)![0]).toEqual({ revealed: false })
      expect(style.mock.calls.at(-1)![0]).toEqual({ revealed: false })
      expect(link()).toHaveClass('is-hidden')
      expect(link().style.color).toBe('blue')
      expect(link().style.position).toBe('absolute')
    })
  })

  describe('reveal', () => {
    it('is revealed when it receives focus from the Tab key', async () => {
      const { user } = await render(<Page />)
      expect(revealed()).toBe(false)

      await user.tab()

      expect(link()).toHaveFocus()
      expect(link()).toHaveAttribute('data-revealed')
    })

    it.each(HIDDEN_PROPERTIES.map((name) => ({ name })))(
      'writes no $name while revealed',
      async ({ name }) => {
        const { user } = await render(<Page />)
        expect(link().style.getPropertyValue(name)).not.toBe('')

        await user.tab()

        expect(link().style.getPropertyValue(name)).toBe('')
      },
    )

    it('keeps the app style while revealed', async () => {
      const { user } = await render(<Page linkProps={{ style: { color: 'red' } }} />)

      await user.tab()

      expect(link().style.cssText).toBe(serialize('color: red'))
    })

    it('passes revealed true to the className and style functions while revealed', async () => {
      const className = vi.fn((state: { revealed: boolean }) =>
        state.revealed ? 'is-revealed' : 'is-hidden',
      )
      const style = vi.fn((state: { revealed: boolean }) => ({
        color: state.revealed ? 'green' : 'red',
      }))
      const { user } = await render(<Page linkProps={{ className, style }} />)
      expect(link()).toHaveClass('is-hidden')
      expect(link().style.color).toBe('red')

      await user.tab()

      expect(className.mock.calls.at(-1)![0]).toEqual({ revealed: true })
      expect(style.mock.calls.at(-1)![0]).toEqual({ revealed: true })
      expect(link()).toHaveClass('is-revealed')
      expect(link().style.color).toBe('green')
    })

    it('is hidden again when the focus moves on', async () => {
      const { user } = await render(<Page />)
      await user.tab()
      expect(revealed()).toBe(true)

      await user.tab()

      expect(byTestId('nav-1')).toHaveFocus()
      expect(revealed()).toBe(false)
      expect(link().style.cssText).toBe(HIDDEN_TEXT)
    })

    it('is revealed when a script focuses it', async () => {
      await render(<Page />)
      expect(revealed()).toBe(false)

      await act(async () => {
        link().focus()
      })

      expect(revealed()).toBe(true)
    })
  })

  describe('pressed pointer', () => {
    it('stays revealed while a pointer is pressed on it after the focus is lost', async () => {
      await render(<Page />)
      await act(async () => {
        link().focus()
      })
      await press()

      await act(async () => {
        link().blur()
      })

      expect(link()).not.toHaveFocus()
      expect(revealed()).toBe(true)
      expect(link().style.cssText).toBe('')

      await release('pointerup')

      expect(revealed()).toBe(false)
      expect(link().style.cssText).toBe(HIDDEN_TEXT)
    })

    it('is hidden right after the blur when no pointer is pressed', async () => {
      await render(<Page />)
      await act(async () => {
        link().focus()
      })
      expect(revealed()).toBe(true)

      await act(async () => {
        link().blur()
      })

      expect(revealed()).toBe(false)
    })

    it.each([{ type: 'pointerup' }, { type: 'pointercancel' }] as const)(
      'is revealed by a pressed pointer alone and hidden again on $type',
      async ({ type }) => {
        await render(<Page />)
        expect(link()).not.toHaveFocus()
        expect(revealed()).toBe(false)

        await press()

        expect(revealed()).toBe(true)

        await release(type)

        expect(revealed()).toBe(false)
      },
    )
  })

  describe('hydration', () => {
    it('is revealed at mount when it is already focused at hydration', async () => {
      const { container, hydrate } = await renderToString(<Page />)
      const server = container.querySelector('[data-testid="skip"]') as HTMLElement
      expect(server.hasAttribute('data-revealed')).toBe(false)
      server.focus()
      expect(document.activeElement).toBe(server)

      await hydrate()

      expect(link()).toHaveFocus()
      expect(link()).toHaveAttribute('data-revealed')
      expect(link().style.cssText).toBe('')

      // Removing a focused element blurs it in Chromium; the hydrated root unmounts outside an act scope.
      await act(async () => {
        link().blur()
      })
    })

    it('stays hidden after hydration when it is not focused', async () => {
      const { hydrate } = await renderToString(<Page />)

      await hydrate()

      expect(link()).not.toHaveFocus()
      expect(revealed()).toBe(false)
      expect(link().style.cssText).toBe(HIDDEN_TEXT)
    })
  })

  describe('activation', () => {
    it('focuses the target on a click and leaves the URL and history alone', async () => {
      const { user } = await render(<Page />)
      const before = watchNavigation()
      expect(document.activeElement).not.toBe(main())
      expect(main().hasAttribute('tabindex')).toBe(false)

      await user.click(link())

      expect(document.activeElement).toBe(main())
      expect(main()).toHaveAttribute('tabindex', '-1')
      await expectNotNavigated(before)
      expect(window.location.hash).toBe('')
    })

    it('focuses the target on Enter and leaves the URL and history alone', async () => {
      const { user } = await render(<Page />)
      const before = watchNavigation()
      await user.tab()
      expect(link()).toHaveFocus()

      await user.keyboard('{Enter}')

      expect(document.activeElement).toBe(main())
      expect(main()).toHaveAttribute('tabindex', '-1')
      await expectNotNavigated(before)
    })

    it('prevents the click it handles', async () => {
      await render(<Page />)

      const { prevented } = await clickOutcome(link())

      expect(prevented).toBe(true)
      expect(document.activeElement).toBe(main())
    })

    it('can be activated again on the same target', async () => {
      const { user } = await render(<Page />)
      const before = watchNavigation()
      await user.click(link())
      await act(async () => {
        byTestId('nav-1').focus()
      })
      expect(document.activeElement).toBe(byTestId('nav-1'))

      await user.click(link())

      expect(document.activeElement).toBe(main())
      await expectNotNavigated(before)
    })

    it('is hidden again once the focus has moved to the target', async () => {
      const { user } = await render(<Page />)
      await user.tab()
      expect(revealed()).toBe(true)

      await user.keyboard('{Enter}')

      expect(document.activeElement).toBe(main())
      expect(revealed()).toBe(false)
    })

    it.each([
      { name: 'a link inside the target', id: 'inside' },
      { name: 'a link outside the target', id: 'nav-1' },
    ])('removes the tabindex it added when the focus moves to $name', async ({ id }) => {
      const { user } = await render(<Page />)
      await user.click(link())
      expect(main()).toHaveAttribute('tabindex', '-1')

      await act(async () => {
        byTestId(id).focus()
      })

      expect(document.activeElement).toBe(byTestId(id))
      expect(main().hasAttribute('tabindex')).toBe(false)
    })

    it('focuses a target that cannot take focus by adding tabindex, without a focus ring', async () => {
      const { user } = await render(<Page />)
      const focus = vi.spyOn(main(), 'focus')

      await user.click(link())

      expect(focus.mock.calls).toEqual([
        [{ preventScroll: true }],
        [{ preventScroll: true, focusVisible: false }],
      ])
    })

    it('scrolls the target to the start with no behavior, after focusing it', async () => {
      const { user } = await render(<Page />)
      const focus = vi.spyOn(main(), 'focus')

      await user.click(link())

      expect(scrollIntoView.mock.calls).toEqual([[{ block: 'start', inline: 'nearest' }]])
      expect(scrollIntoView.mock.contexts).toEqual([main()])
      expect(focus.mock.invocationCallOrder.at(-1)!).toBeLessThan(
        scrollIntoView.mock.invocationCallOrder[0],
      )
    })

    it('focuses a target that has tabindex -1 and keeps the attribute', async () => {
      const { user } = await render(<Frame kind="heading" />)
      const target = byTestId('target')
      const focus = vi.spyOn(target, 'focus')

      await user.click(link())

      expect(document.activeElement).toBe(target)
      expect(focus.mock.calls).toEqual([[{ preventScroll: true }]])

      await act(async () => {
        byTestId('elsewhere').focus()
      })

      expect(document.activeElement).not.toBe(target)
      expect(target).toHaveAttribute('tabindex', '-1')
    })

    it('focuses a control target without adding a tabindex', async () => {
      const { user } = await render(<Frame kind="input" />)
      const target = byTestId('target')
      const focus = vi.spyOn(target, 'focus')

      await user.click(link())

      expect(document.activeElement).toBe(target)
      expect(target.hasAttribute('tabindex')).toBe(false)
      expect(focus.mock.calls).toEqual([[{ preventScroll: true }]])
    })

    it.skipIf(isJSDOM)('moves the next Tab to the first control inside the target', async () => {
      const { user } = await render(<Page />)
      await user.click(link())
      expect(document.activeElement).toBe(main())

      await user.tab()

      expect(document.activeElement).toBe(byTestId('inside'))
    })

    it.skipIf(isJSDOM)(
      'does not show a focus ring on a target it made focusable',
      async (context) => {
        if (!supportsFocusVisibleOption()) {
          context.skip()
        }
        const { user } = await render(<Page />)
        await user.tab()
        expect(link().matches(':focus-visible')).toBe(true)

        await user.keyboard('{Enter}')

        expect(document.activeElement).toBe(main())
        expect(main().matches(':focus-visible')).toBe(false)
      },
    )

    it.skipIf(isJSDOM)('keeps the focus ring on a control target', async () => {
      const { user } = await render(<Frame kind="input" />)
      await user.tab()
      expect(link().matches(':focus-visible')).toBe(true)

      await user.keyboard('{Enter}')

      expect(document.activeElement).toBe(byTestId('target'))
      expect(byTestId('target').matches(':focus-visible')).toBe(true)
    })
  })

  describe.skipIf(isJSDOM)('scroll', () => {
    it('puts the target 64 px from the top with a scroll-margin-top of 64 px', async () => {
      onTestFinished(() => window.scrollTo(0, 0))
      const { user } = await render(<Scrolling margin />)
      expect(window.scrollY).toBe(0)

      await user.click(link())

      expect(document.activeElement).toBe(main())
      expect(Math.abs(main().getBoundingClientRect().top - 64)).toBeLessThanOrEqual(1)
    })

    it('puts the target at the top without a scroll margin, not in the middle', async () => {
      onTestFinished(() => window.scrollTo(0, 0))
      const { user } = await render(<Scrolling margin={false} />)
      expect(window.scrollY).toBe(0)

      await user.click(link())

      expect(document.activeElement).toBe(main())
      expect(Math.abs(main().getBoundingClientRect().top)).toBeLessThanOrEqual(1)
    })
  })

  describe('requests it does not handle', () => {
    it('handles a plain click', async () => {
      await render(<Page />)
      await act(async () => {
        link().focus()
      })

      const { prevented } = await clickOutcome(link())

      expect(prevented).toBe(true)
      expect(document.activeElement).toBe(main())
    })

    it.each([
      { name: 'Ctrl', init: { ctrlKey: true } },
      { name: 'Meta', init: { metaKey: true } },
      { name: 'Shift', init: { shiftKey: true } },
      { name: 'Alt', init: { altKey: true } },
      { name: 'the middle button', init: { button: 1 } },
    ])('leaves a click with $name to the browser', async ({ init }) => {
      await render(<Page />)
      await act(async () => {
        link().focus()
      })

      const { prevented } = await clickOutcome(link(), init)

      expect(prevented).toBe(false)
      expect(link()).toHaveFocus()
      expect(main().hasAttribute('tabindex')).toBe(false)
    })

    it('runs the app onClick and then handles the click', async () => {
      const onClick = vi.fn()
      await render(<Page linkProps={{ onClick }} />)

      const { prevented } = await clickOutcome(link())

      expect(onClick).toHaveBeenCalledTimes(1)
      expect(prevented).toBe(true)
      expect(document.activeElement).toBe(main())
    })

    it('does nothing more when the app onClick calls preventDefault', async () => {
      const onClick = vi.fn((event: any) => event.preventDefault())
      await render(<Page linkProps={{ onClick }} />)
      await act(async () => {
        link().focus()
      })

      await clickOutcome(link())

      expect(onClick).toHaveBeenCalledTimes(1)
      expect(link()).toHaveFocus()
      expect(main().hasAttribute('tabindex')).toBe(false)
    })

    it('leaves the click to the browser when the app onClick calls preventBaseUIHandler', async () => {
      const onClick = vi.fn((event: any) => event.preventBaseUIHandler())
      await render(<Page linkProps={{ onClick }} />)
      await act(async () => {
        link().focus()
      })

      const { prevented } = await clickOutcome(link())

      expect(onClick).toHaveBeenCalledTimes(1)
      expect(prevented).toBe(false)
      expect(link()).toHaveFocus()
      expect(main().hasAttribute('tabindex')).toBe(false)
    })
  })

  describe('target not found or not focusable', () => {
    it('leaves the click to the browser and warns once when no element has the id', async () => {
      await render(<Bare linkProps={{ targetId: 'absent-target' }} />)
      await act(async () => {
        link().focus()
      })
      let outcome: { prevented: boolean } | undefined

      await expect(async () => {
        outcome = await clickOutcome(link())
      }).toWarnDev(/SkipNavLink found no element with id "absent-target"/)

      expect(outcome!.prevented).toBe(false)
      expect(link()).toHaveFocus()

      await expect(async () => {
        outcome = await clickOutcome(link())
      }).not.toWarnDev()

      expect(outcome!.prevented).toBe(false)
    })

    it('leaves the click to the browser, removes its tabindex and names the cause when the target cannot take focus', async () => {
      await render(
        <Frame kind="disabled" id="stuck-target" linkProps={{ targetId: 'stuck-target' }} />,
      )
      await act(async () => {
        link().focus()
      })
      let outcome: { prevented: boolean } | undefined

      await expect(async () => {
        outcome = await clickOutcome(link())
      }).toWarnDev(/^(?![\s\S]*found no element)[\s\S]*SkipNavLink[\s\S]*"stuck-target"/)

      expect(outcome!.prevented).toBe(false)
      expect(link()).toHaveFocus()
      expect(byTestId('target').hasAttribute('tabindex')).toBe(false)

      await expect(async () => {
        await clickOutcome(link())
      }).not.toWarnDev()
    })

    it.skipIf(isJSDOM)('does not focus an inert target, and removes its tabindex', async () => {
      await render(<Page linkProps={{ targetId: 'main-content' }} />)
      main().setAttribute('inert', '')
      await act(async () => {
        link().focus()
      })
      let outcome: { prevented: boolean } | undefined

      await expect(async () => {
        outcome = await clickOutcome(link())
      }).toWarnDev(/SkipNavLink/)

      expect(outcome!.prevented).toBe(false)
      expect(link()).toHaveFocus()
      expect(main().hasAttribute('tabindex')).toBe(false)
    })

    it.skipIf(isJSDOM)('does not focus a hidden target, and removes its tabindex', async () => {
      await render(<Page />)
      main().setAttribute('hidden', '')
      await act(async () => {
        link().focus()
      })
      let outcome: { prevented: boolean } | undefined

      await expect(async () => {
        outcome = await clickOutcome(link())
      }).toWarnDev(/SkipNavLink/)

      expect(outcome!.prevented).toBe(false)
      expect(link()).toHaveFocus()
      expect(main().hasAttribute('tabindex')).toBe(false)
    })
  })

  describe('finding the target', () => {
    it('finds a target added after the mount', async () => {
      const { setProps, user } = await render(<Late target="none" />)

      await setProps({ target: 'main' })
      await user.click(link())

      expect(document.activeElement).toBe(main())
    })

    it('finds the element that replaced the target', async () => {
      const { setProps, user } = await render(<Late target="main" />)
      await user.click(link())
      const first = main()
      expect(document.activeElement).toBe(first)

      await setProps({ target: 'section' })
      expect(main()).not.toBe(first)
      await user.click(link())

      expect(main().tagName).toBe('SECTION')
      expect(document.activeElement).toBe(main())
    })

    it('focuses the target of each of several links', async () => {
      const { user } = await render(<Two />)

      await user.click(byTestId('skip-search'))

      expect(document.activeElement).toBe(byTestId('search'))

      await user.click(link())

      expect(document.activeElement).toBe(main())
    })

    it('looks the target up in the shadow root of the link', async () => {
      const decoy = document.createElement('div')
      decoy.id = 'main-content'
      decoy.tabIndex = -1
      document.body.append(decoy)
      onTestFinished(() => decoy.remove())
      const shadow = createShadowHost()
      onTestFinished(shadow.remove)
      const { user } = await render(<Page />, { container: shadow.container })
      const inShadow = (id: string) =>
        shadow.shadowRoot.querySelector(`[data-testid="${id}"]`) as HTMLElement

      await user.click(inShadow('skip'))

      expect(shadow.shadowRoot.activeElement).toBe(inShadow('main'))
      expect(document.activeElement).not.toBe(decoy)
    })

    it('handles the click when a base element points at another page', async () => {
      const base = document.createElement('base')
      base.href = '/other/'
      document.head.append(base)
      onTestFinished(() => base.remove())
      await render(<Page />)
      const before = window.location.href

      const { prevented } = await clickOutcome(link())

      expect(prevented).toBe(true)
      expect(document.activeElement).toBe(main())
      expect(window.location.href).toBe(before)
    })
  })

  describe('server rendering', () => {
    it('writes the href and the nine hidden declarations and no data-revealed on the server', async () => {
      const { container } = await renderToString(<Page />)
      const server = container.querySelector('[data-testid="skip"]') as HTMLElement

      expect(server.tagName).toBe('A')
      expect(server.getAttribute('href')).toBe('#main-content')
      expect(server.style.cssText).toBe(HIDDEN_TEXT)
      expect(server.hasAttribute('data-revealed')).toBe(false)
      expect(server).toHaveTextContent('Skip to main content')
    })

    it('hydrates without a warning or an error and keeps the attributes', async () => {
      const { container, hydrate } = await renderToString(<Page />)
      const server = container.querySelector('[data-testid="skip"]') as HTMLElement
      const before = server.getAttributeNames().map((name) => [name, server.getAttribute(name)])

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()

      const after = link()
      expect(after.getAttributeNames().map((name) => [name, after.getAttribute(name)])).toEqual(
        before,
      )
      expect(after.style.cssText).toBe(HIDDEN_TEXT)
    })
  })
})
