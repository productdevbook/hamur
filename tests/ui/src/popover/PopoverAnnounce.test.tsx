import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import { Popover } from '@base-ui/react/popover'
import {
  createRenderer,
  enterWithMouse,
  isJSDOM,
  pressWithScreenReader,
  pressWithTouch,
  waitSingleFrame,
} from '#test-utils'
import { reset as resetLoggedWarnings } from '../../../../packages/ui-utils/src/createLogOnce'
import {
  InDialog,
  Note,
  Scene,
  Several,
  Switching,
  TEXT,
  popup,
  regions,
  spoken,
  trigger,
} from './announceFixtures'

const CONTROL_WARNING = 'focusable element inside'
const MODAL_WARNING = 'both `announce` and `modal`'

async function frames() {
  await act(async () => {
    await waitSingleFrame()
    await waitSingleFrame()
  })
}

async function waitForSpoken(text = [TEXT]) {
  await waitFor(() => {
    expect(spoken()).toEqual(text)
  })
}

// Without a Portal a closed popup can stay in the document, hidden.
async function waitForClosed() {
  await waitFor(() => {
    expect(trigger()).toHaveAttribute('aria-expanded', 'false')
  })
}

describe('<Popover.Root announce />', () => {
  const { render, renderToString } = createRenderer()

  beforeEach(() => {
    resetLoggedWarnings()
  })

  describe('without it', () => {
    it('renders a dialog that takes focus, and no status region', async () => {
      const { user } = await render(<Scene rootProps={{ announce: false }} />)

      expect(trigger()).toHaveAttribute('aria-haspopup', 'dialog')
      expect(regions()).toHaveLength(0)

      await user.click(trigger())

      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
      expect(popup()).toHaveAttribute('role', 'dialog')
      expect(regions()).toHaveLength(0)
    })
  })

  describe('attributes', () => {
    it('renders a note its trigger expands and controls, with no aria-haspopup', async () => {
      const { user } = await render(<Scene />)

      expect(trigger()).not.toHaveAttribute('aria-haspopup')
      expect(trigger()).toHaveAttribute('aria-expanded', 'false')

      await user.click(trigger())

      expect(popup()).toHaveAttribute('role', 'note')
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
      expect(trigger()).toHaveAttribute('aria-controls', popup()!.id)
      expect(trigger()).not.toHaveAttribute('aria-describedby')
    })

    it('labels the note by its Title and Description', async () => {
      const { user } = await render(
        <Scene>
          <Popover.Title>Billing</Popover.Title>
          <Popover.Description>Monthly.</Popover.Description>
        </Scene>,
      )

      await user.click(trigger())

      await waitFor(() => {
        expect(popup()).toHaveAttribute('aria-labelledby', screen.getByText('Billing').id)
      })
      expect(popup()).toHaveAttribute('aria-describedby', screen.getByText('Monthly.').id)
    })
  })

  describe('the status region', () => {
    it('is beside the trigger and empty before the first press', async () => {
      await render(<Scene />)

      expect(regions()).toHaveLength(1)
      expect(trigger().nextElementSibling).toBe(regions()[0])
      expect(regions()[0]).toHaveAttribute('aria-atomic', 'true')
      expect(spoken()).toEqual([''])
    })

    it.each([
      { name: 'in place', portal: false },
      { name: 'in a portal', portal: true },
    ])('holds the text of a popup $name while open, on every open', async ({ portal }) => {
      const { user } = await render(<Scene portal={portal} />)

      for (let i = 0; i < 2; i += 1) {
        await user.click(trigger())
        await waitForSpoken()
        await user.click(trigger())
        await waitForClosed()
        expect(spoken()).toEqual([''])
      }
    })

    it('puts a space between the Title and the Description', async () => {
      const { user } = await render(
        <Scene>
          <Popover.Title>Billing</Popover.Title>
          <Popover.Description>Monthly.</Popover.Description>
        </Scene>,
      )

      await user.click(trigger())

      await waitForSpoken(['Billing Monthly.'])
    })

    it('stays empty with defaultOpen', async () => {
      await render(<Scene rootProps={{ defaultOpen: true }} />)
      await frames()

      expect(popup()).not.toBe(null)
      expect(spoken()).toEqual([''])
    })

    it('stays empty when `open` is set from outside', async () => {
      const { setProps } = await render(<Note rootProps={{ open: false }} />)

      await setProps({ rootProps: { open: true } })
      await frames()

      expect(popup()).not.toBe(null)
      expect(spoken()).toEqual([''])
    })

    it('stays empty when a press asks to close a popup that stays open', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Scene rootProps={{ open: true, onOpenChange }} />)

      await user.click(trigger())
      await frames()

      expect(onOpenChange.mock.calls.map(([open]) => open)).toEqual([false])
      expect(popup()).not.toBe(null)
      expect(spoken()).toEqual([''])
    })

    it('speaks the text that replaces a placeholder', async () => {
      const { user, setProps } = await render(<Scene>Loading</Scene>)
      await user.click(trigger())
      await waitForSpoken(['Loading'])

      await setProps({ children: 'Charged monthly.' })

      await waitForSpoken(['Charged monthly.'])
    })

    it('stays beside its trigger when the triggers are reordered', async () => {
      const { user, setProps } = await render(<Several order={['a', 'b', 'c']} />)

      await setProps({ order: ['c', 'b', 'a'] })
      expect(screen.getAllByRole('button').map((each) => each.id)).toEqual(['c', 'b', 'a'])

      await user.click(screen.getByTestId('c'))
      await waitForSpoken([TEXT, '', ''])
      await user.click(screen.getByTestId('a'))
      await waitForSpoken(['', '', TEXT])
    })

    it.skipIf(isJSDOM)('leaves out the previous note while the Viewport morphs', async () => {
      const animations = globalThis.BASE_UI_ANIMATIONS_DISABLED
      globalThis.BASE_UI_ANIMATIONS_DISABLED = false
      const { user } = await render(<Switching />)
      await user.click(screen.getByTestId('one'))
      await waitForSpoken(['First note.', ''])

      await user.click(screen.getByTestId('two'))

      await waitFor(() => {
        expect(spoken()[1]).not.toBe('')
      })
      expect(document.querySelector('[data-previous]')).toHaveTextContent('First note.')
      expect(spoken()).toEqual(['', 'Second note.'])
      globalThis.BASE_UI_ANIMATIONS_DISABLED = animations
    })

    it('stays empty on hover, and speaks the press that keeps the popup open', async () => {
      const { user } = await render(<Scene triggerProps={{ openOnHover: true, delay: 0 }} />)

      enterWithMouse(trigger())
      await waitFor(() => {
        expect(popup()).not.toBe(null)
      })
      await frames()
      expect(spoken()).toEqual([''])

      await user.click(trigger())

      await waitForSpoken()
      expect(popup()).not.toBe(null)
    })

    it('is one per detached trigger, moves its text and leaves with its trigger', async () => {
      const handle = Popover.createHandle()
      function Detached({ second = true }) {
        return (
          <div>
            <Popover.Trigger handle={handle}>First</Popover.Trigger>
            {second ? <Popover.Trigger handle={handle}>Second</Popover.Trigger> : null}
            <Popover.Root handle={handle} announce>
              <Popover.Positioner>
                <Popover.Popup data-testid="popup">{TEXT}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Root>
          </div>
        )
      }
      const { user, setProps } = await render(<Detached />)

      expect(regions()).toHaveLength(2)
      await user.click(screen.getByRole('button', { name: 'First' }))
      await waitForSpoken([TEXT, ''])
      await user.click(screen.getByRole('button', { name: 'Second' }))
      await waitForSpoken(['', TEXT])

      await setProps({ second: false })

      await waitFor(() => {
        expect(regions()).toHaveLength(1)
      })
    })
  })

  describe('focus', () => {
    it('stays on the trigger for a mouse press', async () => {
      const { user } = await render(<Scene />)

      await user.click(trigger())
      await waitForSpoken()

      expect(trigger()).toHaveFocus()
    })

    it.each(['{Enter}', ' '])('stays on the trigger for the key "%s"', async (key) => {
      const { user } = await render(<Scene />)
      act(() => trigger().focus())

      await user.keyboard(key)
      await waitForSpoken()
      expect(trigger()).toHaveFocus()

      await user.keyboard(key)
      await waitForClosed()
    })

    it.each([
      {
        name: 'a finger',
        press: (element: HTMLElement) => {
          pressWithTouch(element)
          fireEvent.click(element, { detail: 1 })
        },
      },
      { name: 'a screen reader', press: pressWithScreenReader },
    ])('stays on the trigger for a press by $name', async ({ press }) => {
      await render(<Scene />)
      act(() => trigger().focus())

      press(trigger())
      await waitForSpoken()

      expect(trigger()).toHaveFocus()
    })

    it('follows an explicit initialFocus', async () => {
      const { user } = await render(<Scene popupProps={{ initialFocus: true }} />)

      await user.click(trigger())

      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
    })
  })

  describe('closing', () => {
    async function open() {
      const result = await render(<Scene />)
      await result.user.click(trigger())
      await waitForSpoken()
      return result
    }

    it('closes on Escape with focus still on the trigger', async () => {
      const { user } = await open()

      await user.keyboard('{Escape}')
      await waitForClosed()

      expect(trigger()).toHaveFocus()
      expect(spoken()).toEqual([''])
    })

    it('closes on a press outside', async () => {
      const { user } = await open()

      await user.click(document.body)
      await waitForClosed()

      expect(spoken()).toEqual([''])
    })

    it('closes on Tab and moves to the next element', async () => {
      const { user } = await open()

      await user.tab()
      await waitForClosed()

      expect(screen.getByTestId('after')).toHaveFocus()
      expect(spoken()).toEqual([''])
    })
  })

  describe('a note with a control, whose trigger moved', () => {
    it.each([
      { name: 'Tab enters the note', shift: false, to: 'inside', expanded: 'true' },
      { name: 'Shift+Tab leaves it', shift: true, to: 'b', expanded: 'false' },
    ])('$name', async ({ shift, to, expanded }) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const inside = <button data-testid="inside">Terms</button>
      const { user, setProps } = await render(<Several order={['a', 'b', 'c']}>{inside}</Several>)
      await user.click(screen.getByTestId('a'))
      await waitForSpoken(['Terms', '', ''])

      await setProps({ order: ['b', 'a', 'c'] })
      await act(async () => screen.getByTestId('a').focus())
      expect(screen.getByTestId('a')).toHaveAttribute('aria-expanded', 'true')
      await user.tab({ shift })

      await waitFor(() => {
        expect(screen.getByTestId(to)).toHaveFocus()
      })
      expect(screen.getByTestId('a')).toHaveAttribute('aria-expanded', expanded)
      warn.mockRestore()
    })
  })

  describe('in a modal Dialog', () => {
    it('speaks the note, and Escape closes only the note', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<InDialog onOpenChange={onOpenChange} />)
      await waitFor(() => {
        expect(screen.getByTestId('dialog')).toContainElement(document.activeElement as HTMLElement)
      })

      await user.click(trigger())
      await waitForSpoken()
      expect(screen.getByTestId('dialog')).toContainElement(regions()[0])
      expect(regions()[0].closest('[aria-hidden="true"], [inert]')).toBe(null)

      await user.keyboard('{Escape}')
      await waitForClosed()

      expect(screen.getByTestId('dialog')).not.toBe(null)
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(trigger()).toHaveFocus()
    })
  })

  describe('development warnings', () => {
    function collect() {
      const messages: string[] = []
      const spy = vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
        messages.push(args.map(String).join(' '))
      })
      return {
        count: (part: string) => messages.filter((message) => message.includes(part)).length,
        restore: () => spy.mockRestore(),
      }
    }

    it.each([
      { name: 'warns of a link in the popup', content: <a href="#terms">The terms</a>, count: 1 },
      { name: 'says nothing of text', content: <b>The terms</b>, count: 0 },
    ])('$name', async ({ content, count }) => {
      const warnings = collect()
      const { user } = await render(<Scene>{content}</Scene>)

      await user.click(trigger())
      await waitForSpoken(['The terms'])

      expect(warnings.count(CONTROL_WARNING)).toBe(count)
      warnings.restore()
    })

    it.each([
      { modal: true, count: 1 },
      { modal: 'trap-focus', count: 1 },
      { modal: false, count: 0 },
    ])('warns $count times with modal $modal', async ({ modal, count }) => {
      const warnings = collect()

      await render(<Scene rootProps={{ modal }} />)

      expect(warnings.count(MODAL_WARNING)).toBe(count)
      warnings.restore()
    })
  })

  describe('server rendering', () => {
    it('renders the closed button, and adds the region on hydration', async () => {
      const errors = vi.spyOn(console, 'error')
      const { hydrate } = await renderToString(<Scene />)

      expect(trigger()).toHaveAttribute('aria-expanded', 'false')
      expect(trigger()).not.toHaveAttribute('aria-haspopup')
      expect(regions()).toHaveLength(0)

      await act(async () => {
        await hydrate()
      })

      await waitFor(() => {
        expect(regions()).toHaveLength(1)
      })
      expect(errors).not.toHaveBeenCalled()
      errors.mockRestore()
    })
  })
})
