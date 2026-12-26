import { describe, expect, it, vi } from 'vitest'
import { Tour } from '@base-ui/react/tour'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import {
  ControlledTour,
  Page,
  TourDemo,
  byId,
  closeButton,
  next,
  openTour,
  popup,
  previous,
  progress,
  settle,
  skip,
  steps,
  tick,
  title,
  useTargetTimers,
  waitForClosed,
  waitForStep,
} from './fixtures'

function NavigationTour(props: {
  steps: ReturnType<typeof steps>
  rootProps: Record<string, any>
  pageProps?: { form: boolean }
}) {
  return (
    <div>
      <Page {...props.pageProps} />
      <Tour.Root steps={props.steps} {...props.rootProps}>
        <Tour.Trigger data-testid="trigger">Start tour</Tour.Trigger>
        <Tour.Portal>
          <Tour.Backdrop />
          <Tour.Spotlight />
          <Tour.Positioner>
            <Tour.Popup data-testid="popup">
              <Tour.Title>Tour</Tour.Title>
              <Tour.Progress data-testid="progress" />
              <Tour.Previous />
              <Tour.Next />
              <Tour.Close />
            </Tour.Popup>
          </Tour.Positioner>
        </Tour.Portal>
      </Tour.Root>
    </div>
  )
}

/**
 * Moving between steps: Tour.Previous and Tour.Next, `actionsRef.next`, `previous` and `goTo`,
 * `onStepChange` with its id, index, count and reason, `cancel()`, the ends of the list, the four
 * buttons' text and `labels`, and the arrow keys with `keyboardNavigation`, rtl and the cases they
 * are ignored in. Decisions 7, 8, 9, 20 and 21, the Previous and Next props, "Labels", "Keyboard",
 * and groups 3, 7 (the buttons) and 10 of the Neutral test suite in `docs/design/log/tour.md`.
 */
describe('Tour navigation', () => {
  const { render } = createRenderer()

  describe('Tour.Next and Tour.Previous', () => {
    it('moves to the next step with next-press, the id, index and count', async () => {
      const onStepChange = vi.fn()
      const { user } = await render(<TourDemo rootProps={{ onStepChange }} />)
      await openTour(user)
      await user.click(next())
      await waitForStep('2 of 3')
      expect(title()).toHaveTextContent('Search')
      expect(onStepChange).toHaveBeenCalledTimes(1)
      const [id, details] = onStepChange.mock.calls[0]
      expect(id).toBe('two')
      expect(details.reason).toBe('next-press')
      expect(details.index).toBe(1)
      expect(details.count).toBe(3)
      expect(details.event.type).toBe('click')
    })

    it('moves to the previous step with previous-press', async () => {
      const onStepChange = vi.fn()
      const { user } = await render(<TourDemo rootProps={{ onStepChange, defaultStep: 'three' }} />)
      await openTour(user, '3 of 3')
      await user.click(previous())
      await waitForStep('2 of 3')
      expect(onStepChange).toHaveBeenCalledTimes(1)
      expect(onStepChange.mock.calls[0][0]).toBe('two')
      expect(onStepChange.mock.calls[0][1].reason).toBe('previous-press')
      expect(onStepChange.mock.calls[0][1].index).toBe(1)
    })

    it('keeps the step when onStepChange calls cancel()', async () => {
      const onStepChange = vi.fn((_id: string, details: { cancel(): void }) => details.cancel())
      const { user } = await render(<TourDemo rootProps={{ onStepChange }} />)
      await openTour(user)
      await user.click(next())
      expect(onStepChange).toHaveBeenCalledTimes(1)
      await settle()
      expect(progress()).toHaveTextContent('1 of 3')
      expect(title()).toHaveTextContent('Welcome')
    })

    it('skips backwards when the controlled step moves to a missing target', async () => {
      const onStepChange = vi.fn()
      const rootProps = {
        defaultOpen: true,
        missingTarget: 'skip' as const,
        targetTimeout: 0,
        onStepChange,
      }
      const { setProps } = await render(
        <NavigationTour
          steps={steps({ two: { target: '#missing' } })}
          rootProps={{ ...rootProps, step: 'three' }}
        />,
      )
      await waitForStep('3 of 3')
      await setProps({ rootProps: { ...rootProps, step: 'two' } })
      await settle()
      expect(onStepChange.mock.calls[0][0]).toBe('one')
      expect(onStepChange.mock.calls[0][1].reason).toBe('target-missing')
    })

    it('does not move a controlled step until step changes', async () => {
      const onStepChange = vi.fn()
      const { user, setProps } = await render(
        <TourDemo rootProps={{ step: 'one', onStepChange, defaultOpen: true }} />,
      )
      await waitForStep('1 of 3')
      await user.click(next())
      expect(onStepChange).toHaveBeenCalledTimes(1)
      await settle()
      expect(progress()).toHaveTextContent('1 of 3')
      await setProps({ rootProps: { step: 'two', onStepChange, defaultOpen: true } })
      await waitForStep('2 of 3')
    })

    it('follows a ControlledTour through Next and Previous', async () => {
      const { user } = await render(<ControlledTour />)
      await openTour(user)
      await user.click(next())
      await waitForStep('2 of 3')
      await user.click(previous())
      await waitForStep('1 of 3')
    })

    it('makes Previous aria-disabled, data-disabled and focusable on the first step, and a press does nothing', async () => {
      const onStepChange = vi.fn()
      const { user } = await render(<TourDemo rootProps={{ onStepChange }} />)
      await openTour(user)
      expect(previous()).toHaveAttribute('aria-disabled', 'true')
      expect(previous()).toHaveAttribute('data-disabled')
      expect(previous()).not.toHaveAttribute('disabled')
      await act(async () => previous().focus())
      expect(previous()).toHaveFocus()
      await user.click(previous())
      await settle()
      expect(onStepChange).not.toHaveBeenCalled()
      expect(progress()).toHaveTextContent('1 of 3')
    })

    it('enables Previous after the first step', async () => {
      const { user } = await render(<TourDemo />)
      await openTour(user)
      await user.click(next())
      await waitForStep('2 of 3')
      expect(previous()).not.toHaveAttribute('aria-disabled')
      expect(previous()).not.toHaveAttribute('data-disabled')
    })

    it('renders a natively disabled Previous on the first step with focusableWhenDisabled={false}', async () => {
      const { user } = await render(<TourDemo previousProps={{ focusableWhenDisabled: false }} />)
      await openTour(user)
      expect(previous()).toBeDisabled()
    })

    it('reads Done on the last step, has data-last, and closes with complete', async () => {
      const onOpenChange = vi.fn()
      const onStepChange = vi.fn()
      const { user } = await render(
        <TourDemo rootProps={{ onOpenChange, onStepChange, defaultStep: 'two' }} />,
      )
      await openTour(user, '2 of 3')
      expect(next()).toHaveTextContent('Next')
      expect(next()).not.toHaveAttribute('data-last')
      await user.click(next())
      await waitForStep('3 of 3')
      expect(next()).toHaveTextContent('Done')
      expect(next()).toHaveAttribute('data-last')
      onOpenChange.mockClear()
      onStepChange.mockClear()

      await user.click(next())
      await waitForClosed()
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][0]).toBe(false)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('complete')
      expect(onStepChange).not.toHaveBeenCalled()
    })

    it('sets data-direction next after Next, previous after Previous, and none on open', async () => {
      const { user } = await render(<TourDemo />)
      await openTour(user)
      expect(popup()).not.toHaveAttribute('data-direction')
      await user.click(next())
      await waitForStep('2 of 3')
      expect(popup()).toHaveAttribute('data-direction', 'next')
      await user.click(previous())
      await waitForStep('1 of 3')
      expect(popup()).toHaveAttribute('data-direction', 'previous')
    })

    it('sets data-first on the first step and data-last on the last on the Popup', async () => {
      const { user } = await render(<TourDemo />)
      await openTour(user)
      expect(popup()).toHaveAttribute('data-first')
      expect(popup()).not.toHaveAttribute('data-last')
      await user.click(next())
      await user.click(next())
      await waitForStep('3 of 3')
      expect(popup()).not.toHaveAttribute('data-first')
      expect(popup()).toHaveAttribute('data-last')
    })
  })

  describe('prop: actionsRef', () => {
    it.each([
      {
        name: 'next',
        start: 'two',
        call: (actions: any) => actions.next(),
        id: 'three',
        text: '3 of 3',
      },
      {
        name: 'previous',
        start: 'two',
        call: (actions: any) => actions.previous(),
        id: 'one',
        text: '1 of 3',
      },
      {
        name: 'goTo',
        start: 'one',
        call: (actions: any) => actions.goTo('three'),
        id: 'three',
        text: '3 of 3',
      },
    ])('moves with actionsRef.$name and imperative-action', async ({ start, call, id, text }) => {
      const onStepChange = vi.fn()
      const actionsRef = { current: null as any }
      await render(
        <TourDemo
          rootProps={{ onStepChange, actionsRef, defaultOpen: true, defaultStep: start }}
        />,
      )
      await waitFor(() => {
        expect(screen.getByTestId('popup')).toBeInTheDocument()
      })
      await act(async () => call(actionsRef.current))
      await waitForStep(text)
      expect(onStepChange).toHaveBeenCalledTimes(1)
      expect(onStepChange.mock.calls[0][0]).toBe(id)
      expect(onStepChange.mock.calls[0][1].reason).toBe('imperative-action')
    })

    it('does nothing on actionsRef.previous() at the first step', async () => {
      const onStepChange = vi.fn()
      const actionsRef = { current: null as any }
      await render(<TourDemo rootProps={{ onStepChange, actionsRef, defaultOpen: true }} />)
      await waitForStep('1 of 3')
      await act(async () => actionsRef.current.previous())
      await settle()
      expect(onStepChange).not.toHaveBeenCalled()
      expect(progress()).toHaveTextContent('1 of 3')
    })
  })

  describe('button text', () => {
    it('renders the default labels as text and no aria-label on the four buttons', async () => {
      const { user } = await render(<TourDemo />)
      await openTour(user)
      expect(previous()).toHaveTextContent('Previous')
      expect(next()).toHaveTextContent('Next')
      expect(skip()).toHaveTextContent('Skip tour')
      expect(closeButton()).toHaveTextContent('Close tour')
      for (const button of [previous(), next(), skip(), closeButton()]) {
        expect(button).not.toHaveAttribute('aria-label')
      }
    })

    it('writes type button on the four native buttons', async () => {
      const { user } = await render(<TourDemo />)
      await openTour(user)
      for (const button of [previous(), next(), skip(), closeButton()]) {
        expect(button.tagName).toBe('BUTTON')
        expect(button).toHaveAttribute('type', 'button')
      }
    })

    it('renders the app children instead of the labels, on the last step too', async () => {
      const { user } = await render(
        <TourDemo
          previousProps={{ children: 'Back' }}
          nextProps={{ children: 'Onward' }}
          skipProps={{ children: 'Not now' }}
          closeProps={{ children: 'X' }}
        />,
      )
      await openTour(user)
      expect(previous()).toHaveTextContent('Back')
      expect(next()).toHaveTextContent('Onward')
      expect(skip()).toHaveTextContent('Not now')
      expect(closeButton()).toHaveTextContent('X')
      expect(closeButton()).not.toHaveAttribute('aria-label')
      await user.click(next())
      await user.click(next())
      await waitForStep('3 of 3')
      expect(next()).toHaveTextContent('Onward')
    })

    it('uses labels overrides and ignores an undefined override', async () => {
      const { user } = await render(
        <TourDemo
          rootProps={{
            labels: {
              previous: 'Back',
              next: 'Continue',
              finish: 'Finish',
              skip: undefined,
              close: 'Dismiss',
            },
          }}
        />,
      )
      await openTour(user)
      expect(previous()).toHaveTextContent('Back')
      expect(next()).toHaveTextContent('Continue')
      expect(skip()).toHaveTextContent('Skip tour')
      expect(closeButton()).toHaveTextContent('Dismiss')
      await user.click(next())
      await user.click(next())
      await waitForStep('3 of 3')
      expect(next()).toHaveTextContent('Finish')
    })
  })

  describe('arrow keys', () => {
    it('ignores a composing arrow with keyCode 229', async () => {
      const onStepChange = vi.fn()
      const { user } = await render(<NavigationTour steps={steps()} rootProps={{ onStepChange }} />)
      await openTour(user)
      await waitFor(() => expect(popup()).toHaveFocus())
      await fireEvent.keyDown(popup(), { key: 'ArrowRight', keyCode: 229 })
      expect(onStepChange).not.toHaveBeenCalled()
    })

    it('moves next on ArrowRight and previous on ArrowLeft with reason keyboard', async () => {
      const onStepChange = vi.fn()
      const { user } = await render(<TourDemo rootProps={{ onStepChange }} />)
      await openTour(user)
      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
      await user.keyboard('{ArrowRight}')
      await waitForStep('2 of 3')
      expect(onStepChange.mock.calls[0][0]).toBe('two')
      expect(onStepChange.mock.calls[0][1].reason).toBe('keyboard')
      await user.keyboard('{ArrowLeft}')
      await waitForStep('1 of 3')
      expect(onStepChange.mock.calls[1][0]).toBe('one')
      expect(onStepChange.mock.calls[1][1].reason).toBe('keyboard')
    })

    it('swaps the arrows in rtl', async () => {
      const onStepChange = vi.fn()
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <TourDemo rootProps={{ onStepChange }} />
        </DirectionProvider>,
      )
      await openTour(user)
      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
      await user.keyboard('{ArrowLeft}')
      await waitForStep('2 of 3')
      expect(onStepChange.mock.calls[0][1].reason).toBe('keyboard')
      await user.keyboard('{ArrowRight}')
      await waitForStep('1 of 3')
    })

    it('acts on a key pressed on the target', async () => {
      const onStepChange = vi.fn()
      const { user } = await render(<TourDemo rootProps={{ onStepChange, modal: 'trap-focus' }} />)
      await openTour(user)
      await act(async () => byId('target-one').focus())
      await user.keyboard('{ArrowRight}')
      await waitForStep('2 of 3')
    })

    it('does nothing at the ends and never closes', async () => {
      const onStepChange = vi.fn()
      const onOpenChange = vi.fn()
      const { user } = await render(<TourDemo rootProps={{ onStepChange, onOpenChange }} />)
      await openTour(user)
      onOpenChange.mockClear()
      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
      await user.keyboard('{ArrowLeft}')
      await settle()
      expect(onStepChange).not.toHaveBeenCalled()
      expect(progress()).toHaveTextContent('1 of 3')

      await user.keyboard('{ArrowRight}')
      await user.keyboard('{ArrowRight}')
      await waitForStep('3 of 3')
      onStepChange.mockClear()
      await act(async () => popup().focus())
      await user.keyboard('{ArrowRight}')
      await settle()
      expect(onStepChange).not.toHaveBeenCalled()
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(popup()).toBeInTheDocument()
    })

    it('does nothing with keyboardNavigation={false}', async () => {
      const onStepChange = vi.fn()
      const { user } = await render(
        <TourDemo rootProps={{ onStepChange, keyboardNavigation: false }} />,
      )
      await openTour(user)
      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
      await user.keyboard('{ArrowRight}')
      await settle()
      expect(onStepChange).not.toHaveBeenCalled()
      expect(progress()).toHaveTextContent('1 of 3')
    })

    it.each([
      { name: 'an input', testId: 'text-input' },
      { name: 'a radio', testId: 'radio' },
      { name: 'a range', testId: 'range' },
      { name: 'a textarea', testId: 'textarea' },
      { name: 'a contenteditable', testId: 'editable' },
      { name: 'a listbox', testId: 'listbox' },
    ])('ignores the arrows in $name inside the target', async ({ testId }) => {
      const onStepChange = vi.fn()
      const { user } = await render(
        <NavigationTour
          steps={steps({ one: { target: '#form-target' } })}
          rootProps={{ onStepChange, modal: 'trap-focus' }}
          pageProps={{ form: true }}
        />,
      )
      await openTour(user)
      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
      await act(async () => byId(testId).focus())
      expect(byId(testId)).toHaveFocus()
      await fireEvent.keyDown(byId(testId), { key: 'ArrowRight' })
      await settle()
      expect(onStepChange).not.toHaveBeenCalled()
      expect(progress()).toHaveTextContent('1 of 3')
    })

    it('acts on the arrows from a plain button inside the same target', async () => {
      const onStepChange = vi.fn()
      const { user } = await render(
        <TourDemo
          steps={steps({ one: { target: '#form-target' } })}
          rootProps={{ onStepChange, modal: 'trap-focus' }}
          pageProps={{ form: true }}
        />,
      )
      await openTour(user)
      await act(async () => byId('plain-button').focus())
      await fireEvent.keyDown(byId('plain-button'), { key: 'ArrowRight' })
      await waitForStep('2 of 3')
    })

    it('ignores a defaultPrevented arrow key', async () => {
      const onStepChange = vi.fn()
      const { user } = await render(<TourDemo rootProps={{ onStepChange }} />)
      await openTour(user)
      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
      popup().addEventListener('keydown', (event) => event.preventDefault())
      await fireEvent.keyDown(popup(), { key: 'ArrowRight' })
      await settle()
      expect(onStepChange).not.toHaveBeenCalled()
      expect(progress()).toHaveTextContent('1 of 3')
    })

    it('ignores an arrow key while composing', async () => {
      const onStepChange = vi.fn()
      const { user } = await render(<TourDemo rootProps={{ onStepChange }} />)
      await openTour(user)
      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
      await fireEvent.keyDown(popup(), { key: 'ArrowRight', isComposing: true })
      await settle()
      expect(onStepChange).not.toHaveBeenCalled()
      await fireEvent.keyDown(popup(), { key: 'ArrowRight' })
      await waitForStep('2 of 3')
    })

    it('ignores an arrow key outside the popup and the target', async () => {
      const onStepChange = vi.fn()
      const { user } = await render(<TourDemo rootProps={{ onStepChange, modal: false }} />)
      await openTour(user)
      await act(async () => byId('after').focus())
      expect(byId('after')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      await settle()
      expect(onStepChange).not.toHaveBeenCalled()
    })
  })

  describe('while the next target resolves', () => {
    useTargetTimers()

    it('ignores Previous, Next and the arrows, while Skip still closes', async () => {
      const onStepChange = vi.fn()
      const onOpenChange = vi.fn()
      await render(
        <TourDemo
          rootProps={{ onStepChange, onOpenChange, defaultOpen: true }}
          pageProps={{ hidden: ['target-two'] }}
        />,
      )
      await tick(0)
      expect(progress()).toHaveTextContent('1 of 3')
      await fireEvent.click(next())
      await tick(0)
      expect(popup()).toHaveAttribute('aria-busy', 'true')
      expect(onStepChange).toHaveBeenCalledTimes(1)

      await fireEvent.click(next())
      await fireEvent.click(previous())
      await fireEvent.keyDown(popup(), { key: 'ArrowRight' })
      await fireEvent.keyDown(popup(), { key: 'ArrowLeft' })
      await tick(0)
      expect(onStepChange).toHaveBeenCalledTimes(1)
      expect(popup()).toHaveAttribute('aria-busy', 'true')

      await fireEvent.click(skip())
      await tick(0)
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('skip-press')
    })

    it('closes with Escape while resolving', async () => {
      const onOpenChange = vi.fn()
      await render(
        <TourDemo
          rootProps={{ onOpenChange, defaultOpen: true }}
          pageProps={{ hidden: ['target-two'] }}
        />,
      )
      await tick(0)
      await fireEvent.click(next())
      await tick(0)
      expect(popup()).toHaveAttribute('aria-busy', 'true')
      await fireEvent.keyDown(popup(), { key: 'Escape' })
      await tick(0)
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('escape-key')
    })
  })
})
