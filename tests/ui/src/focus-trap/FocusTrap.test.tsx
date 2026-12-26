import { composingKey } from '../neutral/composingKey'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { createRenderer, firePointer, isJSDOM } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import {
  Controlled,
  Empty,
  InDialog,
  InFrame,
  Nested,
  NoControls,
  Page,
  Radios,
  Removal,
  ShadowTrap,
  Toggle,
  WithInside,
  WithMenu,
  blurAll,
  byId,
  createShadowHost,
  deepActiveElement,
  fillFrame,
  focus,
  guards,
  isGuard,
  isMarked,
  isUnmarked,
  keyDown,
  reasons,
  settle,
  trap,
} from './fixtures'

/**
 * The behavior tests of Focus Trap. Upstream has no public focus trap (its `FloatingFocusManager`
 * is internal), so this file is the spec (decision 54, `docs/design/log/focus-trap.md`: the 52
 * rows, the API and the neutral suite plan, on top of `focus-trap-research.md`): it is written once
 * in the neutral form and runs on every adapter and on the React mirror.
 *
 * `FocusTrap` is one `div`, found by `data-testid="trap"`. The default content is an input (Name),
 * Save and Close. Initial focus waits one frame, so it is awaited with `waitFor`; a negative check
 * runs after `settle()` (two frames and a few tasks). `keyDown()` dispatches one `keydown` and
 * reads the focus in the same task, for the "no frame between" rows and for targets that are not
 * focused. jsdom has no `inert` behaviour, no layout and no scrolling, so the tests that need the
 * platform to refuse focus, to scroll or to run its focus fixup run in a browser only.
 */

const refuse = (_active: boolean, details: any) => details.cancel()
const preventDefault = (event: Event) => event.preventDefault()

interface State {
  active: boolean
  modal: boolean
}
const stateClassName = (state: State) => `active-${state.active} modal-${state.modal}`
const stateStyle = (state: State) => ({ outlineWidth: state.active ? '2px' : '0px' })

/** Renders `<Controlled>` inactive, then activates it: the trap is mounted before the input that precedes activation. */
async function renderInactive(
  render: ReturnType<typeof createRenderer>['render'],
  props: Record<string, any> = {},
) {
  const result = await render(<Controlled active={false} {...props} />)
  const activate = (extra: Record<string, any> = {}) =>
    result.setProps({ active: true, ...props, ...extra })
  const deactivate = (extra: Record<string, any> = {}) =>
    result.setProps({ active: false, ...props, ...extra })
  return { ...result, activate, deactivate }
}

function addToBody(testId: string) {
  const element = document.createElement('div')
  element.setAttribute('data-testid', testId)
  document.body.appendChild(element)
  onTestFinished(() => element.remove())
  return element
}

function listenOnDocument(type: string, listener: (event: any) => void) {
  document.addEventListener(type, listener)
  onTestFinished(() => document.removeEventListener(type, listener))
}

describe('<FocusTrap />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders a div with no role, no aria-modal, no aria-hidden and no name', async () => {
      await render(<Page />)

      expect(trap().tagName).toBe('DIV')
      expect(trap()).not.toHaveAttribute('role')
      expect(trap()).not.toHaveAttribute('aria-modal')
      expect(trap()).not.toHaveAttribute('aria-hidden')
      expect(trap()).not.toHaveAttribute('aria-label')
      expect(trap()).not.toHaveAttribute('aria-labelledby')
      expect(screen.queryByRole('dialog')).toBe(null)
    })

    it('writes no aria-hidden anywhere on the page under modal', async () => {
      await render(<Page />)
      await waitFor(() => {
        expect(isMarked(byId('before'))).toBe(true)
      })

      expect(
        document.querySelectorAll('[aria-hidden]:not([data-base-ui-focus-guard])'),
      ).toHaveLength(0)
      expect(document.querySelectorAll('[aria-modal]')).toHaveLength(0)
    })

    it('has tabindex="-1" and data-active while active, and neither while inactive', async () => {
      const { activate, deactivate } = await renderInactive(render)

      expect(trap()).not.toHaveAttribute('tabindex')
      expect(trap()).not.toHaveAttribute('data-active')

      await activate()
      expect(trap()).toHaveAttribute('tabindex', '-1')
      expect(trap()).toHaveAttribute('data-active')

      await deactivate()
      expect(trap()).not.toHaveAttribute('tabindex')
      expect(trap()).not.toHaveAttribute('data-active')
    })

    it('writes no data attribute but data-active and data-slot', async () => {
      await render(<Page />)

      const names = trap()
        .getAttributeNames()
        .filter((name) => name.startsWith('data-') && name !== 'data-testid')
      expect(names.toSorted()).toEqual(['data-active', 'data-slot'])
      expect(trap().getAttribute('data-slot')).toBe('focus-trap')
    })

    it('renders the guards as the first and last children while active, and none while inactive', async () => {
      const { activate, deactivate } = await renderInactive(render)

      expect(trap().firstElementChild).toBe(byId('name'))
      expect(trap().lastElementChild).toBe(byId('close'))
      expect(trap().querySelectorAll('[data-base-ui-focus-guard]')).toHaveLength(0)

      await activate()
      const { before, after } = guards()
      expect(trap().querySelectorAll('[data-base-ui-focus-guard]')).toHaveLength(2)
      for (const guard of [before, after]) {
        expect(guard.tagName).toBe('SPAN')
        expect(guard).toHaveAttribute('data-base-ui-focus-guard')
        expect(guard).toHaveAttribute('tabindex', '0')
        expect(
          guard.getAttribute('aria-hidden') === 'true' || guard.getAttribute('role') === 'button',
        ).toBe(true)
      }
      expect(before.nextElementSibling).toBe(byId('name'))
      expect(after.previousElementSibling).toBe(byId('close'))

      await deactivate()
      expect(trap().querySelectorAll('[data-base-ui-focus-guard]')).toHaveLength(0)
    })

    it('keeps a tabIndex the app passes', async () => {
      const { activate } = await renderInactive(render, { trapProps: { tabIndex: 0 } })

      expect(trap()).toHaveAttribute('tabindex', '0')
      await activate()
      expect(trap()).toHaveAttribute('tabindex', '0')
    })

    it('passes the state { active, modal } to className and style functions', async () => {
      const { activate } = await renderInactive(render, {
        trapProps: { className: stateClassName, style: stateStyle, modal: false },
      })

      expect(trap()).toHaveClass('active-false', 'modal-false')
      expect(trap().style.outlineWidth).toBe('0px')
      await activate()
      expect(trap()).toHaveClass('active-true', 'modal-false')
      expect(trap().style.outlineWidth).toBe('2px')
    })
  })

  describe('activation', () => {
    it('focuses the first tabbable when mounted active', async () => {
      expect(document.activeElement).toBe(document.body)
      await render(<Page />)

      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })
    })

    it('focuses the first tabbable when active becomes true', async () => {
      const { activate } = await renderInactive(render)
      await settle()
      expect(document.activeElement).toBe(document.body)

      await activate()
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })
    })

    it('focuses the first descendant with an autofocus attribute before an earlier tabbable', async () => {
      const { activate } = await renderInactive(render)
      byId('close').setAttribute('autofocus', '')

      await activate()
      await waitFor(() => {
        expect(byId('close')).toHaveFocus()
      })
    })

    it('skips an autofocus element that is not focusable', async () => {
      const { activate } = await renderInactive(render)
      const close = byId('close') as HTMLButtonElement
      close.setAttribute('autofocus', '')
      close.disabled = true

      await activate()
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })
    })

    it.each([
      { pointerType: 'touch', expected: 'trap' },
      { pointerType: 'mouse', expected: 'name' },
      { pointerType: 'pen', expected: 'name' },
    ])(
      'focuses $expected when activated after a $pointerType press',
      async ({ pointerType, expected }) => {
        const { activate } = await renderInactive(render)

        await firePointer.down(byId('open'), { pointerType, timeStamp: 1 })
        await activate()
        await waitFor(() => {
          expect(byId(expected)).toHaveFocus()
        })
      },
    )

    it('focuses the region when nothing inside is tabbable', async () => {
      await render(<Empty />)

      await waitFor(() => {
        expect(trap()).toHaveFocus()
      })
    })

    it('moves nothing with initialFocus={false}', async () => {
      // Not modal: a modal trap makes the focused Open inert, and the platform moves focus to body.
      const { activate } = await renderInactive(render, {
        trapProps: { initialFocus: false, modal: false },
      })
      await focus(byId('open'))

      await activate()
      await settle()
      expect(trap()).toHaveAttribute('data-active')
      expect(byId('open')).toHaveFocus()
    })

    it('focuses the default target with initialFocus={true}', async () => {
      await render(<Page trapProps={{ initialFocus: true }} />)

      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })
    })

    it('focuses the element of an initialFocus ref', async () => {
      const { setProps } = await renderInactive(render)
      const ref = { current: byId('save') }

      await setProps({ active: true, trapProps: { initialFocus: ref } })
      await waitFor(() => {
        expect(byId('save')).toHaveFocus()
      })
    })

    it.each([
      { type: 'keyboard', input: 'a keydown' },
      { type: 'mouse', input: 'a mouse press' },
      { type: 'touch', input: 'a touch press' },
      { type: 'pen', input: 'a pen press' },
      { type: 'keyboard', input: 'a virtual press' },
      { type: '', input: 'no input' },
    ])('passes "$type" to an initialFocus function after $input', async ({ type, input }) => {
      const initialFocus = vi.fn(() => true)
      const { activate, user } = await renderInactive(render, { trapProps: { initialFocus } })

      if (input === 'a keydown') {
        await user.keyboard('{Shift}')
      } else if (input === 'a virtual press') {
        await firePointer.down(byId('open'), { pointerType: '', detail: 0, timeStamp: 1 })
      } else if (input !== 'no input') {
        await firePointer.down(byId('open'), { pointerType: type, timeStamp: 1 })
      }
      expect(initialFocus).not.toHaveBeenCalled()
      await activate()
      await waitFor(() => {
        expect(initialFocus).toHaveBeenCalled()
      })
      expect(initialFocus).toHaveBeenLastCalledWith(type)
    })

    it.each([
      { name: 'an element', result: 'save', expected: 'save' },
      { name: 'true', result: true, expected: 'name' },
      { name: 'null', result: null, expected: 'name' },
    ])(
      'focuses $expected when the initialFocus function returns $name',
      async ({ result, expected }) => {
        const initialFocus = () => (typeof result === 'string' ? byId(result) : result)
        const { activate } = await renderInactive(render, { trapProps: { initialFocus } })

        await activate()
        await waitFor(() => {
          expect(byId(expected)).toHaveFocus()
        })
      },
    )

    it.each([
      { name: 'false', result: false },
      { name: 'undefined', result: undefined },
    ])('moves nothing when the initialFocus function returns $name', async ({ result }) => {
      const { activate } = await renderInactive(render, {
        trapProps: { initialFocus: () => result, modal: false },
      })
      await focus(byId('open'))

      await activate()
      await settle()
      expect(trap()).toHaveAttribute('data-active')
      expect(byId('open')).toHaveFocus()
    })

    it('moves nothing when focus is already inside', async () => {
      const { activate } = await renderInactive(render)
      await focus(byId('save'))
      expect(byId('save')).toHaveFocus()

      await activate()
      await settle()
      expect(byId('save')).toHaveFocus()
    })

    it('focuses again each time active becomes true', async () => {
      const { activate, deactivate } = await renderInactive(render)
      await focus(byId('open'))
      await activate()
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })
      await deactivate()
      await waitFor(() => {
        expect(byId('open')).toHaveFocus()
      })

      await activate()
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })
    })

    it('focuses without waiting for a frame after a virtual press', async () => {
      const { activate } = await renderInactive(render)

      await firePointer.down(byId('open'), { pointerType: '', detail: 0, timeStamp: 1 })
      await activate()
      expect(byId('name')).toHaveFocus()
    })

    it('focuses the region with preventScroll', async () => {
      const { activate } = await renderInactive(render, { children: <NoControls /> })
      const spy = vi.spyOn(trap(), 'focus')

      await expect(async () => {
        await activate()
        await waitFor(() => {
          expect(trap()).toHaveFocus()
        })
        await settle()
      }).toWarnDev('tabbable')
      expect(spy).toHaveBeenCalledWith(expect.objectContaining({ preventScroll: true }))
    })

    describe.skipIf(isJSDOM)('scrolling', () => {
      it('does not scroll the page to a focused region', async () => {
        onTestFinished(() => window.scrollTo(0, 0))
        const { activate } = await renderInactive(render, {
          spacer: true,
          trapProps: { modal: false },
          children: <NoControls />,
        })
        window.scrollTo(0, 0)

        await activate()
        await waitFor(() => {
          expect(trap()).toHaveFocus()
        })
        expect(window.scrollY).toBe(0)
      })

      it('scrolls the page to a focused control', async () => {
        onTestFinished(() => window.scrollTo(0, 0))
        const { activate } = await renderInactive(render, { spacer: true })
        window.scrollTo(0, 0)

        await activate()
        await waitFor(() => {
          expect(byId('name')).toHaveFocus()
        })
        expect(window.scrollY).toBeGreaterThan(0)
      })
    })
  })

  describe('Tab', () => {
    it('moves Tab on the last control to the first, in the same keydown', async () => {
      await render(<Page />)
      await focus(byId('close'))

      const { prevented, focused } = await keyDown(byId('close'), { key: 'Tab' })
      expect(prevented).toBe(true)
      expect(focused).toBe(byId('name'))
    })

    it('moves Shift+Tab on the first control to the last, in the same keydown', async () => {
      await render(<Page />)
      await focus(byId('name'))

      const { prevented, focused } = await keyDown(byId('name'), { key: 'Tab', shiftKey: true })
      expect(prevented).toBe(true)
      expect(focused).toBe(byId('close'))
    })

    it('cycles with Tab and Shift+Tab', async () => {
      const { user } = await render(<Page />)
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })

      await user.tab()
      expect(byId('save')).toHaveFocus()
      await user.tab()
      expect(byId('close')).toHaveFocus()
      await user.tab()
      expect(byId('name')).toHaveFocus()
      await user.tab({ shift: true })
      expect(byId('close')).toHaveFocus()
    })

    it('does not intercept Tab in the middle', async () => {
      await render(<Page />)
      await focus(byId('save'))

      const forward = await keyDown(byId('save'), { key: 'Tab' })
      expect(forward.prevented).toBe(false)
      expect(forward.focused).toBe(byId('save'))
      const backward = await keyDown(byId('save'), { key: 'Tab', shiftKey: true })
      expect(backward.prevented).toBe(false)
      expect(backward.focused).toBe(byId('save'))
    })

    it('reads the tabbables at each Tab: a control disabled while active is skipped', async () => {
      await render(<Page />)
      await focus(byId('close'))
      expect((await keyDown(byId('close'), { key: 'Tab' })).focused).toBe(byId('name'))

      await act(async () => {
        ;(byId('name') as HTMLInputElement).disabled = true
      })
      await focus(byId('close'))
      const { prevented, focused } = await keyDown(byId('close'), { key: 'Tab' })
      expect(prevented).toBe(true)
      expect(focused).toBe(byId('save'))
    })

    it.each([
      { name: 'Tab', shiftKey: false },
      { name: 'Shift+Tab', shiftKey: true },
    ])(
      'prevents $name and keeps focus on the region when nothing is tabbable',
      async ({ shiftKey }) => {
        await render(<Empty />)
        await waitFor(() => {
          expect(trap()).toHaveFocus()
        })

        const { prevented, focused } = await keyDown(trap(), { key: 'Tab', shiftKey })
        expect(prevented).toBe(true)
        expect(focused).toBe(trap())
        await settle()
        expect(trap()).toHaveFocus()
      },
    )

    it('does not intercept Tab while inactive', async () => {
      await render(<Controlled active={false} />)
      await focus(byId('close'))

      const { prevented, focused } = await keyDown(byId('close'), { key: 'Tab' })
      expect(prevented).toBe(false)
      expect(focused).toBe(byId('close'))
    })

    it.each([
      { guard: 'after', from: 'close', expected: 'name' },
      { guard: 'before', from: 'name', expected: 'close' },
    ])(
      'moves focus on the $guard guard, entered from inside, to $expected',
      async ({ guard, from, expected }) => {
        await render(<Page />)
        await focus(byId(from))

        await focus(guards()[guard as 'before' | 'after'])
        await waitFor(() => {
          expect(byId(expected)).toHaveFocus()
        })
      },
    )

    it.each([
      { guard: 'before', from: 'before', expected: 'name' },
      { guard: 'after', from: 'after', expected: 'close' },
    ])(
      'moves focus on the $guard guard, entered from outside, to the near edge ($expected)',
      async ({ guard, from, expected }) => {
        await render(<Page trapProps={{ modal: false }} />)
        await focus(byId(from))
        expect(byId(from)).toHaveFocus()

        await focus(guards()[guard as 'before' | 'after'])
        await waitFor(() => {
          expect(byId(expected)).toHaveFocus()
        })
      },
    )

    it.each([
      { guard: 'before', expected: 'name' },
      { guard: 'after', expected: 'close' },
    ])(
      'moves focus on the $guard guard, entered with no related target, to $expected',
      async ({ guard, expected }) => {
        await render(<Page />)
        await waitFor(() => {
          expect(byId('name')).toHaveFocus()
        })
        await blurAll()
        expect(document.activeElement).toBe(document.body)

        await focus(guards()[guard as 'before' | 'after'])
        await waitFor(() => {
          expect(byId(expected)).toHaveFocus()
        })
      },
    )

    it('moves focus on a guard to the region when nothing is tabbable', async () => {
      await render(<Empty />)
      await waitFor(() => {
        expect(trap()).toHaveFocus()
      })

      await focus(guards().after)
      await waitFor(() => {
        expect(trap()).toHaveFocus()
      })
    })

    it('keeps one radio per group in the cycle', async () => {
      await render(
        <Page>
          <Radios />
        </Page>,
      )
      await act(async () => {
        ;(byId('medium') as HTMLInputElement).checked = true
      })
      await focus(byId('first'))

      const backward = await keyDown(byId('first'), { key: 'Tab', shiftKey: true })
      expect(backward.prevented).toBe(true)
      expect(backward.focused).toBe(byId('medium'))
      const forward = await keyDown(byId('medium'), { key: 'Tab' })
      expect(forward.prevented).toBe(true)
      expect(forward.focused).toBe(byId('first'))
    })

    describe('inside', () => {
      it('moves Tab from the last control to the inside element, and from it to the first control', async () => {
        await render(<WithInside />)
        await focus(byId('close'))

        const out = await keyDown(byId('close'), { key: 'Tab' })
        expect(out.prevented).toBe(true)
        expect(out.focused).toBe(byId('help'))
        const back = await keyDown(byId('help'), { key: 'Tab' })
        expect(back.prevented).toBe(true)
        expect(back.focused).toBe(byId('name'))
      })

      it('moves Shift+Tab from the first control to the inside element, and from it to the last control', async () => {
        await render(<WithInside />)
        await focus(byId('name'))

        const out = await keyDown(byId('name'), { key: 'Tab', shiftKey: true })
        expect(out.prevented).toBe(true)
        expect(out.focused).toBe(byId('help'))
        const back = await keyDown(byId('help'), { key: 'Tab', shiftKey: true })
        expect(back.prevented).toBe(true)
        expect(back.focused).toBe(byId('close'))
      })

      it('visits the inside elements in the given order', async () => {
        await render(
          <WithInside
            trapProps={{
              modal: false,
              inside: () => [
                document.querySelector<HTMLElement>('[data-testid="help"]'),
                document.querySelector<HTMLElement>('[data-testid="before"]'),
              ],
            }}
          />,
        )
        await focus(byId('close'))

        expect((await keyDown(byId('close'), { key: 'Tab' })).focused).toBe(byId('help'))
        expect((await keyDown(byId('help'), { key: 'Tab' })).focused).toBe(byId('before'))
        expect((await keyDown(byId('before'), { key: 'Tab' })).focused).toBe(byId('name'))
      })

      it('reads the inside function at each Tab', async () => {
        const { setProps } = await render(
          <WithInside showHelp={false} trapProps={{ modal: false }} />,
        )
        await focus(byId('close'))
        expect((await keyDown(byId('close'), { key: 'Tab' })).focused).toBe(byId('name'))

        await setProps({ showHelp: true, trapProps: { modal: false } })
        await focus(byId('close'))
        expect((await keyDown(byId('close'), { key: 'Tab' })).focused).toBe(byId('help'))
      })

      it('skips an inside element with nothing tabbable', async () => {
        const { container } = await render(
          <WithInside
            trapProps={{
              modal: false,
              inside: () => [document.querySelector<HTMLElement>('[data-testid="spacer-note"]')],
            }}
          />,
        )
        const note = document.createElement('p')
        note.setAttribute('data-testid', 'spacer-note')
        container.appendChild(note)
        await focus(byId('close'))

        const { prevented, focused } = await keyDown(byId('close'), { key: 'Tab' })
        expect(prevented).toBe(true)
        expect(focused).toBe(byId('name'))
      })
    })
  })

  describe('modal', () => {
    it('makes every body child outside the trap inert and marked', async () => {
      const extra = addToBody('extra')
      await render(<Page />)

      await waitFor(() => {
        expect(isMarked(extra)).toBe(true)
      })
      expect(isMarked(byId('before'))).toBe(true)
      expect(isMarked(byId('after'))).toBe(true)
    })

    it('leaves the trap’s ancestors alone and marks their other children', async () => {
      const { container } = await render(<Page />)
      await waitFor(() => {
        expect(isMarked(byId('note'))).toBe(true)
      })

      expect(isUnmarked(container)).toBe(true)
      expect(isUnmarked(byId('page'))).toBe(true)
      expect(isUnmarked(byId('aside'))).toBe(true)
      expect(isUnmarked(trap())).toBe(true)
      expect(isUnmarked(byId('name'))).toBe(true)
    })

    it('marks a background carousel with announcements switched off', async () => {
      const carousel = addToBody('carousel')
      carousel.setAttribute('aria-live', 'off')
      carousel.appendChild(document.createElement('button'))
      await render(<Page />)
      await waitFor(() => expect(isMarked(byId('before'))).toBe(true))

      expect(isMarked(carousel)).toBe(true)
    })

    it.each(['status', 'alert', 'log'])(
      'keeps an implicit live region with role %s',
      async (role) => {
        const region = addToBody('messages')
        region.setAttribute('role', role)
        await render(<Page />)
        await waitFor(() => expect(isMarked(byId('before'))).toBe(true))

        expect(isUnmarked(region)).toBe(true)
      },
    )

    it('leaves a live region alone', async () => {
      await render(<Page />)
      await waitFor(() => {
        expect(isMarked(byId('before'))).toBe(true)
      })

      expect(isUnmarked(byId('live'))).toBe(true)
    })

    it('leaves the inside elements alone', async () => {
      await render(<WithInside />)
      await waitFor(() => {
        expect(isMarked(byId('before'))).toBe(true)
      })

      expect(isUnmarked(byId('help'))).toBe(true)
    })

    it('leaves alone an element added to body after activation', async () => {
      await render(<Page />)
      await waitFor(() => {
        expect(isMarked(byId('before'))).toBe(true)
      })

      const late = addToBody('late')
      await settle()
      expect(isUnmarked(late)).toBe(true)
    })

    it('leaves an element that was already inert inert after deactivation', async () => {
      const { activate, deactivate } = await renderInactive(render)
      byId('after').setAttribute('inert', '')
      await activate()
      await waitFor(() => {
        expect(isMarked(byId('before'))).toBe(true)
      })
      expect(byId('after')).toHaveAttribute('inert')

      await deactivate()
      await settle()
      expect(isUnmarked(byId('before'))).toBe(true)
      expect(byId('after')).toHaveAttribute('inert')
    })

    it('removes every mark on deactivation', async () => {
      const extra = addToBody('extra')
      const { activate, deactivate } = await renderInactive(render)
      await activate()
      await waitFor(() => {
        expect(isMarked(extra)).toBe(true)
      })

      await deactivate()
      await settle()
      expect(isUnmarked(extra)).toBe(true)
      expect(isUnmarked(byId('before'))).toBe(true)
      expect(isUnmarked(byId('open'))).toBe(true)
      expect(isUnmarked(byId('after'))).toBe(true)
      expect(document.querySelectorAll('[data-base-ui-inert]')).toHaveLength(0)
    })

    it('removes every mark on unmount', async () => {
      const { setProps } = await render(<Controlled />)
      await waitFor(() => {
        expect(isMarked(byId('before'))).toBe(true)
      })

      await setProps({ mounted: false })
      await settle()
      expect(document.querySelectorAll('[inert], [data-base-ui-inert]')).toHaveLength(0)
    })

    it('marks the outside only once focus is inside', async () => {
      const { activate } = await renderInactive(render)
      const open = byId('open')
      const before = byId('before')
      await focus(open)
      const atFocusIn: boolean[] = []
      const atMark: Array<Element | null> = []
      listenOnDocument('focusin', () => {
        atFocusIn.push(open.hasAttribute('inert') || before.hasAttribute('inert'))
      })
      const observer = new MutationObserver(() => {
        if (open.hasAttribute('inert') && atMark.length === 0) {
          atMark.push(document.activeElement)
        }
      })
      observer.observe(open, { attributes: true, attributeFilter: ['inert'] })
      onTestFinished(() => observer.disconnect())

      await activate()
      await waitFor(() => {
        expect(atMark).toHaveLength(1)
      })
      expect(atMark[0]).toBe(byId('name'))
      expect(atFocusIn).toEqual([false])
    })

    it('removes the marks before focus returns', async () => {
      const { activate, deactivate } = await renderInactive(render)
      await focus(byId('open'))
      await activate()
      await waitFor(() => {
        expect(isMarked(byId('open'))).toBe(true)
      })
      expect(byId('name')).toHaveFocus()
      const atReturn: boolean[] = []
      byId('open').addEventListener('focus', () => {
        atReturn.push(isUnmarked(byId('open')) && isUnmarked(byId('before')))
      })

      await deactivate()
      await waitFor(() => {
        expect(byId('open')).toHaveFocus()
      })
      expect(atReturn).toEqual([true])
    })

    it('removes the marks and keeps focus when modal turns off while active', async () => {
      const { setProps } = await render(<Controlled active />)
      await waitFor(() => {
        expect(isMarked(byId('before'))).toBe(true)
      })
      await focus(byId('save'))

      await setProps({ active: true, trapProps: { modal: false } })
      await settle()
      expect(isUnmarked(byId('before'))).toBe(true)
      expect(isUnmarked(byId('after'))).toBe(true)
      expect(byId('save')).toHaveFocus()
      expect(trap()).toHaveAttribute('data-active')
    })

    it('marks the outside without moving focus when modal turns on while active', async () => {
      const { setProps } = await render(<Controlled active trapProps={{ modal: false }} />)
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })
      await focus(byId('save'))
      await settle()
      expect(isUnmarked(byId('before'))).toBe(true)

      await setProps({ active: true, trapProps: { modal: true } })
      await waitFor(() => {
        expect(isMarked(byId('before'))).toBe(true)
      })
      expect(byId('save')).toHaveFocus()
    })

    it('re-marks without moving focus when inside changes while active', async () => {
      const { setProps } = await render(<WithInside trapProps={{ inside: [] }} />)
      await waitFor(() => {
        expect(isMarked(byId('help'))).toBe(true)
      })
      await focus(byId('save'))

      await setProps({ trapProps: { inside: [byId('help')] } })
      await settle()
      expect(isUnmarked(byId('help'))).toBe(true)
      expect(isMarked(byId('before'))).toBe(true)
      expect(byId('save')).toHaveFocus()
    })

    it.skipIf(isJSDOM)('does not let a press focus an outside button', async () => {
      const { user } = await render(<Page />)
      await waitFor(() => {
        expect(isMarked(byId('after'))).toBe(true)
      })
      await focus(byId('save'))

      await user.click(byId('after'))
      await settle()
      expect(byId('after')).not.toHaveFocus()
      expect(trap().contains(document.activeElement)).toBe(true)
    })

    it.skipIf(isJSDOM)(
      'lets the platform move focus to body when initialFocus={false} leaves it outside',
      async () => {
        const { activate } = await renderInactive(render, { trapProps: { initialFocus: false } })
        await focus(byId('open'))

        await activate()
        await waitFor(() => {
          expect(isMarked(byId('open'))).toBe(true)
        })
        await waitFor(() => {
          expect(document.activeElement).toBe(document.body)
        })
      },
    )

    describe('modal={false}', () => {
      it('marks nothing', async () => {
        const extra = addToBody('extra')
        await render(<Page trapProps={{ modal: false }} />)
        await waitFor(() => {
          expect(byId('name')).toHaveFocus()
        })

        await settle()
        expect(document.querySelectorAll('[inert], [data-base-ui-inert]')).toHaveLength(0)
        expect(isUnmarked(extra)).toBe(true)
      })

      it('lets a press focus an outside button and does not pull focus back', async () => {
        const { user } = await render(<Page trapProps={{ modal: false }} />)
        await waitFor(() => {
          expect(byId('name')).toHaveFocus()
        })

        await user.click(byId('after'))
        expect(byId('after')).toHaveFocus()
        await settle()
        expect(byId('after')).toHaveFocus()
        expect(trap()).toHaveAttribute('data-active')
      })

      it('still wraps Tab from the last control after focus went outside and came back', async () => {
        const { user } = await render(<Page trapProps={{ modal: false }} />)
        await user.click(byId('after'))
        expect(byId('after')).toHaveFocus()

        await user.click(byId('close'))
        expect(byId('close')).toHaveFocus()
        await user.tab()
        expect(byId('name')).toHaveFocus()
      })
    })
  })

  describe('nesting', () => {
    it('marks the outer trap’s other content when the inner trap activates', async () => {
      const { user } = await render(<Nested />)
      await waitFor(() => {
        expect(isMarked(byId('before'))).toBe(true)
      })
      expect(isUnmarked(byId('outer-input'))).toBe(true)

      await user.click(byId('open-inner'))
      await waitFor(() => {
        expect(byId('inner-input')).toHaveFocus()
      })
      await waitFor(() => {
        expect(isMarked(byId('outer-input'))).toBe(true)
      })
      expect(isMarked(byId('open-inner'))).toBe(true)
      expect(isUnmarked(byId('outer'))).toBe(true)
      expect(isUnmarked(byId('inner'))).toBe(true)
    })

    it('unmarks the outer content, keeps the outer marks and returns focus inside the outer trap', async () => {
      const { user } = await render(<Nested />)
      await user.click(byId('open-inner'))
      await waitFor(() => {
        expect(isMarked(byId('outer-input'))).toBe(true)
      })

      await user.click(byId('close-inner'))
      await waitFor(() => {
        expect(byId('open-inner')).toHaveFocus()
      })
      expect(isUnmarked(byId('outer-input'))).toBe(true)
      expect(isUnmarked(byId('open-inner'))).toBe(true)
      expect(isMarked(byId('before'))).toBe(true)
      expect(isMarked(byId('after'))).toBe(true)
      expect(byId('outer')).toHaveAttribute('data-active')
    })

    it('deactivates only the inner trap on Escape inside it', async () => {
      const outerChange = vi.fn()
      const innerChange = vi.fn()
      const { user } = await render(
        <Nested
          outerProps={{ onActiveChange: outerChange }}
          innerProps={{ onActiveChange: innerChange }}
        />,
      )
      await user.click(byId('open-inner'))
      await waitFor(() => {
        expect(byId('inner-input')).toHaveFocus()
      })

      await user.keyboard('{Escape}')
      expect(innerChange).toHaveBeenCalledTimes(1)
      expect(reasons(innerChange)).toEqual(['escape-key'])
      await waitFor(() => {
        expect(byId('open-inner')).toHaveFocus()
      })
      expect(byId('inner')).not.toHaveAttribute('data-active')
      expect(byId('outer')).toHaveAttribute('data-active')
      expect(outerChange).not.toHaveBeenCalled()
    })

    it('deactivates the outer trap on the next Escape', async () => {
      const outerChange = vi.fn()
      const { user } = await render(<Nested outerProps={{ onActiveChange: outerChange }} />)
      await user.click(byId('open-inner'))
      await waitFor(() => {
        expect(byId('inner-input')).toHaveFocus()
      })
      await user.keyboard('{Escape}')
      await waitFor(() => {
        expect(byId('open-inner')).toHaveFocus()
      })
      expect(outerChange).not.toHaveBeenCalled()

      await user.keyboard('{Escape}')
      expect(outerChange).toHaveBeenCalledTimes(1)
      expect(byId('outer')).not.toHaveAttribute('data-active')
    })
  })

  describe('Escape', () => {
    it('calls onActiveChange(false, details) once with reason escape-key', async () => {
      const onActiveChange = vi.fn()
      const { user } = await render(<Page trapProps={{ onActiveChange }} />)
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })

      await user.keyboard('{Escape}')
      expect(onActiveChange).toHaveBeenCalledTimes(1)
      const [active, details] = onActiveChange.mock.calls[0]
      expect(active).toBe(false)
      expect(details.reason).toBe('escape-key')
      expect(details.event.type).toBe('keydown')
      expect(details.event.key).toBe('Escape')
    })

    it('deactivates an uncontrolled trap, prevents the key and returns focus', async () => {
      const { setProps } = await render(<Controlled mounted={false} />)
      await focus(byId('open'))
      await setProps({ mounted: true })
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })

      const { prevented } = await keyDown(byId('name'), { key: 'Escape' })
      expect(prevented).toBe(true)
      expect(trap()).not.toHaveAttribute('data-active')
      await waitFor(() => {
        expect(byId('open')).toHaveFocus()
      })
    })

    it('handles Escape on the region itself', async () => {
      const onActiveChange = vi.fn()
      await render(<Empty trapProps={{ onActiveChange }} />)
      await waitFor(() => {
        expect(trap()).toHaveFocus()
      })

      await keyDown(trap(), { key: 'Escape' })
      expect(reasons(onActiveChange)).toEqual(['escape-key'])
    })

    it('handles Escape on an inside element', async () => {
      const onActiveChange = vi.fn()
      await render(<WithInside trapProps={{ onActiveChange }} />)
      await focus(byId('help'))

      await keyDown(byId('help'), { key: 'Escape' })
      expect(reasons(onActiveChange)).toEqual(['escape-key'])
    })

    it('stays active and leaves the key alone when details.cancel() is called', async () => {
      const onActiveChange = vi.fn(refuse)
      await render(<Page trapProps={{ onActiveChange }} />)
      await focus(byId('name'))

      const { prevented } = await keyDown(byId('name'), { key: 'Escape' })
      expect(onActiveChange).toHaveBeenCalledTimes(1)
      expect(prevented).toBe(false)
      await settle()
      expect(trap()).toHaveAttribute('data-active')
      expect(byId('name')).toHaveFocus()
    })

    it('stops a handled Escape before a parent listener', async () => {
      const parent = vi.fn()
      listenOnDocument('keydown', parent)
      const onActiveChange = vi.fn()
      await render(<Page trapProps={{ onActiveChange }} />)
      await focus(byId('name'))

      await keyDown(byId('name'), { key: 'Escape' })
      expect(onActiveChange).toHaveBeenCalledTimes(1)
      expect(parent).not.toHaveBeenCalled()
    })

    it('lets a handled Escape reach a parent listener with details.allowPropagation()', async () => {
      const parent = vi.fn()
      listenOnDocument('keydown', parent)
      const onActiveChange = vi.fn((_active: boolean, details: any) => details.allowPropagation())
      await render(<Page trapProps={{ onActiveChange }} />)
      await focus(byId('name'))

      await keyDown(byId('name'), { key: 'Escape' })
      expect(onActiveChange).toHaveBeenCalledTimes(1)
      expect(parent).toHaveBeenCalledTimes(1)
      expect(trap()).not.toHaveAttribute('data-active')
    })

    it('lets a canceled Escape reach a parent listener', async () => {
      const parent = vi.fn()
      listenOnDocument('keydown', parent)
      await render(<Page trapProps={{ onActiveChange: refuse }} />)
      await focus(byId('name'))

      await keyDown(byId('name'), { key: 'Escape' })
      expect(parent).toHaveBeenCalledTimes(1)
    })

    it('ignores an Escape that was already default-prevented', async () => {
      const onActiveChange = vi.fn()
      await render(<Page trapProps={{ onActiveChange }} />)
      await focus(byId('name'))
      const name = byId('name')
      name.addEventListener('keydown', preventDefault)
      onTestFinished(() => name.removeEventListener('keydown', preventDefault))

      await keyDown(byId('name'), { key: 'Escape' })
      expect(onActiveChange).not.toHaveBeenCalled()
      expect(trap()).toHaveAttribute('data-active')
    })

    it.each([
      { name: 'isComposing', init: { isComposing: true } },
      { name: 'keyCode 229', init: { keyCode: 229 } },
    ])('ignores an Escape during composition ($name)', async ({ init }) => {
      const onActiveChange = vi.fn()
      await render(<Page trapProps={{ onActiveChange }} />)
      await focus(byId('name'))

      expect(composingKey(byId('name'), 'Escape')).toBe(true)
      const { prevented } = await keyDown(byId('name'), { key: 'Escape', ...init })
      expect(prevented).toBe(false)
      expect(onActiveChange).not.toHaveBeenCalled()
      expect(trap()).toHaveAttribute('data-active')
    })

    it('ignores an Escape right after compositionend, and handles the next one', async () => {
      const onActiveChange = vi.fn()
      await render(<Page trapProps={{ onActiveChange }} />)
      await focus(byId('name'))

      await act(async () => {
        byId('name').dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }))
        byId('name').dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        )
      })
      expect(onActiveChange).not.toHaveBeenCalled()

      await settle()
      await keyDown(byId('name'), { key: 'Escape' })
      expect(reasons(onActiveChange)).toEqual(['escape-key'])
    })

    it('handles no Escape while inactive', async () => {
      const onActiveChange = vi.fn()
      await render(<Controlled active={false} trapProps={{ onActiveChange }} />)
      await focus(byId('name'))

      const { prevented } = await keyDown(byId('name'), { key: 'Escape' })
      expect(prevented).toBe(false)
      expect(onActiveChange).not.toHaveBeenCalled()
    })

    it('deactivates a trap inside a Dialog first and closes the Dialog on the next Escape', async () => {
      const onOpenChange = vi.fn()
      const onActiveChange = vi.fn()
      const { user } = await render(
        <InDialog onOpenChange={onOpenChange} trapProps={{ onActiveChange }} />,
      )
      await waitFor(() => {
        expect(trap()).toHaveAttribute('data-active')
      })
      await focus(byId('name'))

      await user.keyboard('{Escape}')
      expect(reasons(onActiveChange)).toEqual(['escape-key'])
      await settle()
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(byId('dialog')).toBeInTheDocument()
      expect(trap()).not.toHaveAttribute('data-active')

      await user.keyboard('{Escape}')
      await waitFor(() => {
        expect(onOpenChange).toHaveBeenCalledTimes(1)
      })
      expect(onOpenChange.mock.calls[0][0]).toBe(false)
      expect(onActiveChange).toHaveBeenCalledTimes(1)
    })

    it('closes a Menu opened from inside on Escape and leaves the trap active', async () => {
      const onOpenChange = vi.fn()
      const onActiveChange = vi.fn()
      const { user } = await render(
        <WithMenu onOpenChange={onOpenChange} trapProps={{ onActiveChange }} />,
      )
      await settle()
      await focus(byId('menu-trigger'))
      await user.keyboard('{ArrowDown}')
      await waitFor(() => {
        expect(byId('rename')).toHaveFocus()
      })

      await user.keyboard('{Escape}')
      await waitFor(() => {
        expect(screen.queryByTestId('menu-popup')).toBe(null)
      })
      await settle()
      expect(onActiveChange).not.toHaveBeenCalled()
      expect(trap()).toHaveAttribute('data-active')
    })
  })

  describe('return focus', () => {
    it('focuses the element that had focus at activation', async () => {
      const { user } = await render(<Toggle />)
      await user.click(byId('open'))
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })

      await user.click(byId('close'))
      await waitFor(() => {
        expect(byId('open')).toHaveFocus()
      })
    })

    it('returns focus with preventScroll', async () => {
      const { user } = await render(<Toggle />)
      await user.click(byId('open'))
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })
      const spy = vi.spyOn(byId('open'), 'focus')

      await user.click(byId('close'))
      await waitFor(() => {
        expect(byId('open')).toHaveFocus()
      })
      expect(spy).toHaveBeenLastCalledWith(expect.objectContaining({ preventScroll: true }))
    })

    it('returns focus with focusVisible after a keyboard deactivation, and without it after a press', async () => {
      const { user } = await render(<Toggle />)
      const spy = vi.spyOn(byId('open'), 'focus')
      await user.click(byId('open'))
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })
      await user.keyboard('{Escape}')
      await waitFor(() => {
        expect(byId('open')).toHaveFocus()
      })
      expect(spy).toHaveBeenLastCalledWith(
        expect.objectContaining({ preventScroll: true, focusVisible: true }),
      )

      await user.click(byId('open'))
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })
      spy.mockClear()
      await user.click(byId('close'))
      await waitFor(() => {
        expect(byId('open')).toHaveFocus()
      })
      expect(
        (spy.mock.lastCall?.[0] as { focusVisible?: boolean } | undefined)?.focusVisible,
      ).not.toBe(true)
    })

    it.skipIf(isJSDOM)('does not scroll the page when it returns focus', async () => {
      onTestFinished(() => window.scrollTo(0, 0))
      const { user } = await render(<Toggle spacer />)
      await user.click(byId('open'))
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })
      await waitFor(() => {
        expect(window.scrollY).toBeGreaterThan(0)
      })
      const scrollY = window.scrollY

      await focus(byId('close'))
      await keyDown(byId('close'), { key: 'Escape' })
      await waitFor(() => {
        expect(byId('open')).toHaveFocus()
      })
      expect(window.scrollY).toBe(scrollY)
    })

    it.skipIf(isJSDOM)('makes the returned focus match :focus-visible after Escape', async () => {
      const { user } = await render(<Toggle />)
      await user.click(byId('open'))
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })

      await user.keyboard('{Escape}')
      await waitFor(() => {
        expect(byId('open')).toHaveFocus()
      })
      expect(byId('open').matches(':focus-visible')).toBe(true)
    })

    it('returns to earlier focus when the opener becomes disabled', async () => {
      const { activate, deactivate } = await renderInactive(render)
      await focus(byId('before'))
      await activate()
      await waitFor(() => expect(byId('name')).toHaveFocus())
      await deactivate()
      await waitFor(() => expect(byId('before')).toHaveFocus())

      await focus(byId('open'))
      await activate()
      await waitFor(() => expect(byId('name')).toHaveFocus())
      byId('open').setAttribute('disabled', '')
      await deactivate()
      await settle()
      expect(byId('before')).toHaveFocus()
    })

    it('ignores focus history from another document when the opener disappears', async () => {
      const { activate, deactivate, setProps } = await renderInactive(render)
      await focus(byId('before'))
      await activate()
      await waitFor(() => expect(byId('name')).toHaveFocus())
      await deactivate()
      await waitFor(() => expect(byId('before')).toHaveFocus())

      const frame = document.createElement('iframe')
      document.body.append(frame)
      onTestFinished(() => frame.remove())
      const doc = frame.contentDocument!
      const container = doc.body.appendChild(doc.createElement('div'))
      const other = await render(<Controlled active={false} />, { container })
      const button = doc.querySelector<HTMLElement>('[data-testid="open"]')!
      await focus(button)
      await other.setProps({ active: true })
      await waitFor(() => {
        expect(doc.activeElement).toBe(doc.querySelector('[data-testid="name"]'))
      })
      await other.setProps({ active: false })
      await settle()

      await focus(byId('open'))
      await activate()
      await waitFor(() => expect(byId('name')).toHaveFocus())
      await setProps({ active: true, showOpen: false })
      await setProps({ active: false, showOpen: false })
      await settle()
      expect(byId('before')).toHaveFocus()
    })

    it('falls back to the focus history when the return target was removed', async () => {
      const { activate, deactivate, setProps } = await renderInactive(render)
      await focus(byId('before'))
      await activate()
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })
      await deactivate()
      await waitFor(() => {
        expect(byId('before')).toHaveFocus()
      })

      await focus(byId('open'))
      await activate()
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })
      await setProps({ active: true, showOpen: false })
      expect(screen.queryByTestId('open')).toBe(null)
      await setProps({ active: false, showOpen: false })
      await waitFor(() => {
        expect(byId('before')).toHaveFocus()
      })
    })

    it('moves nothing with finalFocus={false}', async () => {
      const { user } = await render(<Toggle trapProps={{ finalFocus: false }} />)
      await user.click(byId('open'))
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })

      await user.click(byId('close'))
      await settle()
      expect(trap()).not.toHaveAttribute('data-active')
      expect(byId('close')).toHaveFocus()
    })

    it('focuses the element of a finalFocus ref', async () => {
      const ref = { current: null as HTMLElement | null }
      const { user } = await render(<Toggle trapProps={{ finalFocus: ref }} />)
      ref.current = byId('after')
      await user.click(byId('open'))
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })

      await user.click(byId('close'))
      await waitFor(() => {
        expect(byId('after')).toHaveFocus()
      })
    })

    it.each([
      { type: 'keyboard', action: 'Escape' },
      { type: 'mouse', action: 'a press on Close' },
    ])('passes "$type" to a finalFocus function after $action', async ({ type, action }) => {
      const finalFocus = vi.fn(() => byId('before'))
      const { user } = await render(<Toggle trapProps={{ finalFocus }} />)
      await user.click(byId('open'))
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })
      expect(finalFocus).not.toHaveBeenCalled()

      if (action === 'Escape') {
        await user.keyboard('{Escape}')
      } else {
        await user.click(byId('close'))
      }
      await waitFor(() => {
        expect(byId('before')).toHaveFocus()
      })
      expect(finalFocus).toHaveBeenLastCalledWith(type)
    })

    it.each([
      { name: 'true', result: true },
      { name: 'null', result: null },
    ])(
      'focuses the default target when the finalFocus function returns $name',
      async ({ result }) => {
        const { user } = await render(<Toggle trapProps={{ finalFocus: () => result }} />)
        await user.click(byId('open'))
        await waitFor(() => {
          expect(byId('name')).toHaveFocus()
        })

        await user.click(byId('close'))
        await waitFor(() => {
          expect(byId('open')).toHaveFocus()
        })
      },
    )

    it('leaves focus where the user moved it outside a modal={false} trap', async () => {
      const { user, setProps } = await render(
        <Controlled active={false} trapProps={{ modal: false }} />,
      )
      await focus(byId('open'))
      await setProps({ active: true, trapProps: { modal: false } })
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })
      await user.click(byId('after'))
      expect(byId('after')).toHaveFocus()

      await setProps({ active: false, trapProps: { modal: false } })
      await settle()
      expect(byId('after')).toHaveFocus()
    })

    it('returns focus when a modal={false} trap deactivates with focus inside', async () => {
      const { setProps } = await render(<Controlled active={false} trapProps={{ modal: false }} />)
      await focus(byId('open'))
      await setProps({ active: true, trapProps: { modal: false } })
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })

      await setProps({ active: false, trapProps: { modal: false } })
      await waitFor(() => {
        expect(byId('open')).toHaveFocus()
      })
    })

    it('returns focus when unmounted while active', async () => {
      const { setProps } = await render(<Controlled mounted={false} />)
      await focus(byId('open'))
      await setProps({ mounted: true })
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })

      await setProps({ mounted: false })
      await waitFor(() => {
        expect(byId('open')).toHaveFocus()
      })
    })

    it('returns focus to the pressed button when body had focus at activation', async () => {
      const { activate, deactivate } = await renderInactive(render)
      expect(document.activeElement).toBe(document.body)
      await firePointer.down(byId('open'), { pointerType: 'mouse', timeStamp: 1 })
      expect(document.activeElement).toBe(document.body)

      await activate()
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })
      await deactivate()
      await waitFor(() => {
        expect(byId('open')).toHaveFocus()
      })
    })
  })

  describe('lost focus', () => {
    it('focuses the region without scrolling when the focused control is removed', async () => {
      const { user } = await render(<Removal />)
      const spy = vi.spyOn(trap(), 'focus')
      await user.click(byId('remove'))

      expect(screen.queryByTestId('remove')).toBe(null)
      await waitFor(() => {
        expect(trap()).toHaveFocus()
      })
      expect(spy).toHaveBeenLastCalledWith(expect.objectContaining({ preventScroll: true }))
    })

    it.skipIf(isJSDOM)('focuses the region when the focused control is hidden', async () => {
      await render(<Page />)
      await focus(byId('save'))

      await act(async () => {
        byId('save').hidden = true
      })
      await waitFor(() => {
        expect(trap()).toHaveFocus()
      })
    })

    it.skipIf(isJSDOM)('focuses the region when the focused control is disabled', async () => {
      await render(<Page />)
      await focus(byId('save'))

      await act(async () => {
        ;(byId('save') as HTMLButtonElement).disabled = true
      })
      await waitFor(() => {
        expect(trap()).toHaveFocus()
      })
    })

    it('does not focus the region when focus moved out by the user under modal={false}', async () => {
      const { user } = await render(<Page trapProps={{ modal: false }} />)
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })

      await user.click(byId('before'))
      await settle()
      expect(byId('before')).toHaveFocus()
    })
  })

  describe('popups inside', () => {
    it('leaves a Menu portalled from inside a modal trap alone, and returns its focus inside', async () => {
      const { user } = await render(<WithMenu />)
      await waitFor(() => {
        expect(isMarked(byId('before'))).toBe(true)
      })
      await focus(byId('menu-trigger'))

      await user.keyboard('{ArrowDown}')
      await waitFor(() => {
        expect(byId('rename')).toHaveFocus()
      })
      for (let node: Element | null = byId('menu-popup'); node; node = node.parentElement) {
        expect(node).not.toHaveAttribute('inert')
      }

      await user.keyboard('{ArrowDown}')
      expect(byId('delete')).toHaveFocus()
      await user.keyboard('{Escape}')
      await waitFor(() => {
        expect(byId('menu-trigger')).toHaveFocus()
      })
      expect(trap()).toHaveAttribute('data-active')
    })
  })

  describe('shadow DOM', () => {
    it('focuses and wraps Tab inside an open shadow root', async () => {
      const shadow = createShadowHost()
      onTestFinished(shadow.remove)
      await render(<ShadowTrap />, { container: shadow.container })
      const get = (testId: string) =>
        shadow.shadowRoot.querySelector(`[data-testid="${testId}"]`) as HTMLElement
      await waitFor(() => {
        expect(deepActiveElement()).toBe(get('name'))
      })

      await act(async () => {
        get('close').focus()
      })
      const { prevented, focused } = await keyDown(get('close'), { key: 'Tab' })
      expect(prevented).toBe(true)
      expect(focused).toBe(get('name'))
    })

    it('marks shadow siblings of a slotted modal', async () => {
      const shadow = createShadowHost()
      onTestFinished(shadow.remove)
      const slot = shadow.shadowRoot.appendChild(document.createElement('slot'))
      shadow.host.append(shadow.container)
      const modal = await render(<ShadowTrap />, { container: shadow.container })
      await waitFor(() => expect(isMarked(shadow.sibling)).toBe(true))
      expect(isUnmarked(slot)).toBe(true)
      expect(isUnmarked(shadow.host)).toBe(true)
      modal.unmount()
      expect(isUnmarked(shadow.sibling)).toBe(true)
    })

    it('marks the shadow root’s other children and the page outside the host', async () => {
      const outside = addToBody('outside')
      const shadow = createShadowHost()
      onTestFinished(shadow.remove)
      await render(<ShadowTrap />, { container: shadow.container })

      await waitFor(() => {
        expect(isMarked(shadow.sibling)).toBe(true)
      })
      expect(isMarked(outside)).toBe(true)
      expect(isUnmarked(shadow.host)).toBe(true)
      expect(isUnmarked(shadow.container)).toBe(true)
    })

    it('removes the shadow root’s marks on deactivation', async () => {
      const shadow = createShadowHost()
      onTestFinished(shadow.remove)
      const { setProps } = await render(<ShadowTrap trapProps={{ active: true }} />, {
        container: shadow.container,
      })
      await waitFor(() => {
        expect(isMarked(shadow.sibling)).toBe(true)
      })

      await setProps({ trapProps: { active: false } })
      await settle()
      expect(isUnmarked(shadow.sibling)).toBe(true)
    })
  })

  describe.skipIf(isJSDOM)('frames', () => {
    it('counts focus inside an iframe in the region as inside', async () => {
      const onActiveChange = vi.fn()
      await render(<InFrame trapProps={{ onActiveChange }} />)
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })
      const frameInput = fillFrame()

      await act(async () => {
        frameInput.focus()
      })
      expect(document.activeElement).toBe(byId('frame'))
      await settle()
      expect(document.activeElement).toBe(byId('frame'))
      expect(trap()).toHaveAttribute('data-active')
      expect(onActiveChange).not.toHaveBeenCalled()
    })

    it('wraps to the first control when focus leaves the frame for the after guard', async () => {
      await render(<InFrame />)
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })
      const frameInput = fillFrame()
      await act(async () => {
        frameInput.focus()
      })
      expect(document.activeElement).toBe(byId('frame'))

      await focus(guards().after)
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })
    })

    it('does not hear Escape inside the frame', async () => {
      const onActiveChange = vi.fn()
      await render(<InFrame trapProps={{ onActiveChange }} />)
      const frameInput = fillFrame()
      await act(async () => {
        frameInput.focus()
      })

      await keyDown(frameInput, { key: 'Escape' })
      await settle()
      expect(onActiveChange).not.toHaveBeenCalled()
      expect(trap()).toHaveAttribute('data-active')
    })
  })

  describe('controlled', () => {
    it('calls onActiveChange on Escape and stays active until the app changes active', async () => {
      const onActiveChange = vi.fn()
      const { setProps } = await render(<Controlled active trapProps={{ onActiveChange }} />)
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })

      await keyDown(byId('name'), { key: 'Escape' })
      expect(onActiveChange).toHaveBeenCalledTimes(1)
      expect(onActiveChange.mock.calls[0][0]).toBe(false)
      await settle()
      expect(trap()).toHaveAttribute('data-active')
      expect(byId('name')).toHaveFocus()

      await setProps({ active: false, trapProps: { onActiveChange } })
      expect(trap()).not.toHaveAttribute('data-active')
    })

    it('returns focus and fires no onActiveChange when the app sets active={false}', async () => {
      const onActiveChange = vi.fn()
      const { activate, deactivate } = await renderInactive(render, {
        trapProps: { onActiveChange },
      })
      await focus(byId('open'))
      await activate()
      await waitFor(() => {
        expect(byId('name')).toHaveFocus()
      })

      await deactivate()
      await waitFor(() => {
        expect(byId('open')).toHaveFocus()
      })
      expect(onActiveChange).not.toHaveBeenCalled()
    })

    it('starts inactive with defaultActive={false}', async () => {
      await render(<Page trapProps={{ defaultActive: false }} />)
      await settle()

      expect(trap()).not.toHaveAttribute('data-active')
      expect(document.activeElement).toBe(document.body)
      expect(isUnmarked(byId('before'))).toBe(true)
    })
  })

  describe('server rendering', () => {
    it('renders the region with tabindex, data-active and the guards when active, and nothing focused or marked', async () => {
      const { container } = await renderToString(<Page />)

      const region = container.querySelector('[data-testid="trap"]') as HTMLElement
      expect(region).toHaveAttribute('tabindex', '-1')
      expect(region).toHaveAttribute('data-active')
      expect(isGuard(region.firstElementChild)).toBe(true)
      expect(isGuard(region.lastElementChild)).toBe(true)
      expect(region.firstElementChild).toHaveAttribute('tabindex', '0')
      expect(container.querySelectorAll('[inert], [data-base-ui-inert]')).toHaveLength(0)
      expect(document.activeElement).toBe(document.body)
    })

    it('renders no guard, tabindex or data-active when inactive', async () => {
      const { container } = await renderToString(<Page trapProps={{ defaultActive: false }} />)

      const region = container.querySelector('[data-testid="trap"]') as HTMLElement
      expect(region).not.toHaveAttribute('tabindex')
      expect(region).not.toHaveAttribute('data-active')
      expect(region.querySelectorAll('[data-base-ui-focus-guard]')).toHaveLength(0)
    })

    it('focuses and marks after hydration', async () => {
      const { container, hydrate } = await renderToString(<Page />)
      const inContainer = (testId: string) =>
        container.querySelector(`[data-testid="${testId}"]`) as HTMLElement

      await hydrate()
      await waitFor(() => {
        expect(inContainer('name')).toHaveFocus()
      })
      await waitFor(() => {
        expect(isMarked(inContainer('before'))).toBe(true)
      })
    })
  })

  describe('development warnings', () => {
    it('does not warn for a modal trap with controls', async () => {
      await expect(async () => {
        await render(<Page />)
        await settle()
      }).not.toWarnDev()
      expect(trap()).toHaveAttribute('data-active')
    })

    it('warns once when the region is inside an inert ancestor at activation', async () => {
      const { activate, deactivate } = await renderInactive(render, {
        trapProps: { modal: false },
      })
      byId('page').setAttribute('inert', '')

      await expect(async () => {
        await activate()
        await settle()
        await deactivate()
        await settle()
        await activate()
        await settle()
      }).toWarnDev('inert')
    })

    it('warns once when an inside element contains the region', async () => {
      await expect(async () => {
        const { setProps } = await render(
          <Page trapProps={{ inside: () => [document.querySelector('[data-testid="aside"]')] }} />,
        )
        await settle()
        await setProps({
          trapProps: { inside: () => [document.querySelector('[data-testid="aside"]')] },
        })
        await settle()
      }).toWarnDev('inside')
    })

    it('warns when an inside element is inside the region', async () => {
      await expect(async () => {
        await render(
          <Page trapProps={{ inside: () => [document.querySelector('[data-testid="save"]')] }} />,
        )
        await settle()
      }).toWarnDev('inside')
    })

    it('warns once for a modal trap with nothing tabbable inside', async () => {
      const { activate, deactivate } = await renderInactive(render, { children: <NoControls /> })

      await expect(async () => {
        await activate()
        await settle()
        await deactivate()
        await settle()
        await activate()
        await settle()
      }).toWarnDev('tabbable')
    })

    it('does not warn for a modal={false} trap with nothing tabbable inside', async () => {
      await expect(async () => {
        await render(<Empty />)
        await settle()
      }).not.toWarnDev()
      expect(trap()).toHaveAttribute('data-active')
    })
  })
})
