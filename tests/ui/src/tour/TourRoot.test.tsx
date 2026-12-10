import { describe, expect, it, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import {
  ControlledTour,
  STEPS,
  TourDemo,
  backdrop,
  byId,
  closeButton,
  next,
  openTour,
  popup,
  progress,
  queryPopup,
  settle,
  skip,
  title,
  trigger,
  waitForClosed,
  waitForStep,
} from './fixtures'

/**
 * Tour.Root: `open` and `defaultOpen`, `onOpenChange` and `cancel()`, `onOpenChangeComplete`, the
 * `steps` list changing while open, the closing reasons, the function child and the server render.
 * Decisions 2, 3, 4, 12, 13, 21, 34 and 49, the Root's props, "Events and reasons" and "SSR", and
 * groups 1, 4, 5, 6 and 15 of the Neutral test suite in `docs/design/log/tour.md`.
 */
describe('<Tour.Root />', () => {
  const { render, renderToString } = createRenderer()

  describe('open and close', () => {
    it('renders no Portal content while closed', async () => {
      await render(<TourDemo />)
      expect(queryPopup()).toBe(null)
      expect(screen.queryByTestId('positioner')).toBe(null)
      expect(screen.queryByTestId('backdrop')).toBe(null)
      expect(screen.queryByTestId('spotlight')).toBe(null)
      expect(screen.queryByRole('dialog')).toBe(null)
    })

    it('opens at the first step with defaultOpen', async () => {
      await render(<TourDemo rootProps={{ defaultOpen: true }} />)
      await waitForStep('1 of 3')
      expect(title()).toHaveTextContent('Welcome')
    })

    it('opens at defaultStep with defaultOpen', async () => {
      await render(<TourDemo rootProps={{ defaultOpen: true, defaultStep: 'two' }} />)
      await waitForStep('2 of 3')
      expect(title()).toHaveTextContent('Search')
    })

    it('follows a controlled open prop', async () => {
      const { setProps } = await render(<TourDemo rootProps={{ open: false }} />)
      await settle()
      expect(queryPopup()).toBe(null)
      await setProps({ rootProps: { open: true } })
      await waitForStep('1 of 3')
      await setProps({ rootProps: { open: false } })
      await waitForClosed()
    })

    it('does not open a controlled tour until open changes', async () => {
      const onOpenChange = vi.fn()
      const { user, setProps } = await render(
        <TourDemo rootProps={{ open: false, onOpenChange }} />,
      )
      await user.click(trigger())
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][0]).toBe(true)
      await settle()
      expect(queryPopup()).toBe(null)

      await setProps({ rootProps: { open: true, onOpenChange } })
      await waitForStep('1 of 3')
    })

    it('keeps the tour closed when onOpenChange calls cancel()', async () => {
      const onOpenChange = vi.fn((_open: boolean, details: { cancel(): void }) => details.cancel())
      const { user } = await render(<TourDemo rootProps={{ onOpenChange }} />)
      await user.click(trigger())
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      await settle()
      expect(queryPopup()).toBe(null)
      expect(trigger()).not.toHaveAttribute('data-popup-open')
    })

    it('keeps the tour open when onOpenChange cancels a close', async () => {
      const onOpenChange = vi.fn((open: boolean, details: { cancel(): void }) => {
        if (!open) {
          details.cancel()
        }
      })
      const { user } = await render(<TourDemo rootProps={{ onOpenChange }} />)
      await openTour(user)
      await user.click(closeButton())
      expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.anything())
      await settle()
      expect(popup()).toBeInTheDocument()
    })

    it('follows a ControlledTour that takes every change', async () => {
      const { user } = await render(<ControlledTour />)
      await openTour(user)
      await user.click(next())
      await waitForStep('2 of 3')
      await user.click(closeButton())
      await waitForClosed()
    })

    it('calls onOpenChangeComplete with true after opening and false after closing', async () => {
      const onOpenChangeComplete = vi.fn()
      const { user } = await render(<TourDemo rootProps={{ onOpenChangeComplete }} />)
      await openTour(user)
      await waitFor(() => {
        expect(onOpenChangeComplete).toHaveBeenCalledWith(true)
      })
      expect(onOpenChangeComplete).not.toHaveBeenCalledWith(false)
      await user.click(closeButton())
      await waitFor(() => {
        expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false)
      })
    })
  })

  describe('prop: steps', () => {
    it('keeps the shown step by id when the list is reordered while open', async () => {
      const onStepChange = vi.fn()
      const { user, setProps } = await render(<TourDemo rootProps={{ onStepChange }} />)
      await openTour(user)
      await user.click(next())
      await waitForStep('2 of 3')
      onStepChange.mockClear()

      await setProps({ steps: [STEPS[1], STEPS[2], STEPS[0]] })
      await waitForStep('1 of 3')
      expect(title()).toHaveTextContent('Search')
      expect(onStepChange).not.toHaveBeenCalled()
    })

    it('shows the next remaining step with reason none when the shown step is removed', async () => {
      const onStepChange = vi.fn()
      const { user, setProps } = await render(<TourDemo rootProps={{ onStepChange }} />)
      await openTour(user)
      await user.click(next())
      await waitForStep('2 of 3')
      onStepChange.mockClear()

      await setProps({ steps: [STEPS[0], STEPS[2]] })
      await waitFor(() => {
        expect(title()).toHaveTextContent('Settings')
      })
      expect(progress()).toHaveTextContent('2 of 2')
      expect(onStepChange).toHaveBeenCalledTimes(1)
      expect(onStepChange.mock.calls[0][0]).toBe('three')
      expect(onStepChange.mock.calls[0][1].reason).toBe('none')
    })

    it('closes with reason none when the list is emptied while open', async () => {
      const onOpenChange = vi.fn()
      const { user, setProps } = await render(<TourDemo rootProps={{ onOpenChange }} />)
      await openTour(user)
      onOpenChange.mockClear()

      await setProps({ steps: [] })
      await waitForClosed()
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][0]).toBe(false)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('none')
    })

    it('warns about duplicate step ids', async () => {
      await expect(() =>
        render(<TourDemo steps={[STEPS[0], { ...STEPS[1], id: 'one' }]} />),
      ).toWarnDev(/Base UI:[\s\S]*duplicate/i)
    })

    it('does not warn about unique step ids', async () => {
      await expect(() => render(<TourDemo />)).not.toWarnDev()
    })
  })

  describe('closing', () => {
    it.each([
      { name: 'Skip', reason: 'skip-press', press: () => skip() },
      { name: 'Close', reason: 'close-press', press: () => closeButton() },
    ])('closes with $reason on a $name press', async ({ reason, press }) => {
      const onOpenChange = vi.fn()
      const { user } = await render(<TourDemo rootProps={{ onOpenChange }} />)
      await openTour(user)
      onOpenChange.mockClear()
      await user.click(press())
      await waitForClosed()
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][0]).toBe(false)
      expect(onOpenChange.mock.calls[0][1].reason).toBe(reason)
    })

    it('closes with escape-key on Escape', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<TourDemo rootProps={{ onOpenChange }} />)
      await openTour(user)
      onOpenChange.mockClear()
      await user.keyboard('{Escape}')
      await waitForClosed()
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('escape-key')
    })

    it('closes with imperative-action on actionsRef.close()', async () => {
      const onOpenChange = vi.fn()
      const actionsRef = { current: null as any }
      const { user } = await render(<TourDemo rootProps={{ onOpenChange, actionsRef }} />)
      await openTour(user)
      onOpenChange.mockClear()
      await act(async () => actionsRef.current.close())
      await waitForClosed()
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('imperative-action')
    })

    it('unmounts the popup on actionsRef.unmount() after a close that kept it mounted', async () => {
      const actionsRef = { current: null as any }
      const { user } = await render(
        <TourDemo
          rootProps={{
            actionsRef,
            onOpenChange: (_open: boolean, details: any) => details.preventUnmountOnClose(),
          }}
        />,
      )
      await openTour(user)
      await user.click(closeButton())
      await settle()
      expect(queryPopup()).not.toBe(null)
      await act(async () => actionsRef.current.unmount())
      await waitForClosed()
    })

    it('does not close on a Backdrop press by default', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<TourDemo rootProps={{ onOpenChange }} />)
      await openTour(user)
      onOpenChange.mockClear()
      await user.click(backdrop())
      await settle()
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(popup()).toBeInTheDocument()
    })

    it('closes with outside-press on a Backdrop press with disablePointerDismissal={false}', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(
        <TourDemo rootProps={{ onOpenChange, disablePointerDismissal: false }} />,
      )
      await openTour(user)
      onOpenChange.mockClear()
      await user.click(backdrop())
      await waitForClosed()
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('outside-press')
    })

    it('does not close on a press on the target with disablePointerDismissal={false}', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(
        <TourDemo rootProps={{ onOpenChange, disablePointerDismissal: false, modal: false }} />,
      )
      await openTour(user)
      onOpenChange.mockClear()
      await user.click(byId('target-one'))
      await settle()
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(popup()).toBeInTheDocument()
    })

    it.each([
      { name: 'true', modal: true },
      { name: "'trap-focus'", modal: 'trap-focus' },
      { name: 'false', modal: false },
    ])('never closes when focus moves out of the popup with modal $name', async ({ modal }) => {
      const onOpenChange = vi.fn()
      const { user } = await render(<TourDemo rootProps={{ onOpenChange, modal }} />)
      await openTour(user)
      onOpenChange.mockClear()
      await act(async () => byId('after').focus())
      await act(async () => byId('target-one').focus())
      await act(async () => byId('before').focus())
      await settle()
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(popup()).toBeInTheDocument()
    })
  })

  describe('function child', () => {
    it('receives step, index, count, first, last and open for the shown step', async () => {
      const onRenderChild = vi.fn()
      const { user } = await render(<TourDemo onRenderChild={onRenderChild} />)
      expect(onRenderChild.mock.lastCall![0]).toMatchObject({
        step: null,
        index: -1,
        count: 3,
        open: false,
      })

      await openTour(user)
      expect(onRenderChild.mock.lastCall![0]).toMatchObject({
        step: expect.objectContaining({ id: 'one' }),
        index: 0,
        count: 3,
        first: true,
        last: false,
        open: true,
      })

      await user.click(next())
      await user.click(next())
      await waitForStep('3 of 3')
      expect(onRenderChild.mock.lastCall![0]).toMatchObject({
        step: expect.objectContaining({ id: 'three' }),
        index: 2,
        first: false,
        last: true,
        open: true,
      })
    })

    it('turns open false when closing starts, keeps the step through the exit, then gives null', async () => {
      const onRenderChild = vi.fn()
      const { user } = await render(<TourDemo onRenderChild={onRenderChild} />)
      await openTour(user)
      onRenderChild.mockClear()

      await user.click(closeButton())
      await waitForClosed()
      await settle()
      const states = onRenderChild.mock.calls.map(([state]) => state)
      const closing = states.findIndex((state) => state.open === false)
      expect(closing).not.toBe(-1)
      expect(states[closing].step).toMatchObject({ id: 'one' })
      expect(states[closing].index).toBe(0)
      expect(states.at(-1)).toMatchObject({ step: null, index: -1, open: false })
    })

    it('renders the step data the app reads from the function child', async () => {
      const { user } = await render(<TourDemo />)
      await openTour(user)
      expect(title()).toHaveTextContent('Welcome')
      expect(byId('description')).toHaveTextContent('The first control.')
    })
  })

  describe('server rendering', () => {
    it.each([
      { name: 'a closed tour', rootProps: {} },
      { name: 'a defaultOpen tour', rootProps: { defaultOpen: true } },
    ])('renders the Trigger and no popup on the server for $name', async ({ rootProps }) => {
      const { container } = await renderToString(<TourDemo rootProps={rootProps} />)
      const button = container.querySelector('[data-testid="trigger"]')!
      expect(button).toHaveAttribute('aria-haspopup', 'dialog')
      expect(button).toHaveAttribute('type', 'button')
      expect(container.querySelector('[data-testid="popup"]')).toBe(null)
      expect(container.querySelector('[role="dialog"]')).toBe(null)
      expect(document.querySelector('[data-testid="backdrop"]')).toBe(null)
    })

    it.each([
      { name: 'a closed tour', rootProps: {} },
      { name: 'a defaultOpen tour', rootProps: { defaultOpen: true } },
    ])('hydrates $name without a warning or an error', async ({ rootProps }) => {
      const { hydrate } = await renderToString(<TourDemo rootProps={rootProps} />)
      await expect(async () => {
        await expect(hydrate).not.toErrorDev()
      }).not.toWarnDev()
    })

    it('opens a defaultOpen tour after hydration', async () => {
      const { container, hydrate } = await renderToString(
        <TourDemo rootProps={{ defaultOpen: true }} />,
      )
      expect(container.querySelector('[data-testid="popup"]')).toBe(null)
      await hydrate()
      await waitForStep('1 of 3')
      expect(title()).toHaveTextContent('Welcome')
    })

    it('opens from the hydrated Trigger', async () => {
      const { container, hydrate } = await renderToString(<TourDemo />)
      await hydrate()
      const button = container.querySelector<HTMLElement>('[data-testid="trigger"]')!
      await act(async () => button.click())
      await waitForStep('1 of 3')
    })
  })
})
