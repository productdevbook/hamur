import { describe, expect, it, vi } from 'vitest'
import { Tour } from '@base-ui/react/tour'
import { createRenderer } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import {
  ControlledTour,
  Page,
  STEPS,
  TourDemo,
  closeButton,
  next,
  openTour,
  popup,
  queryPopup,
  recordChanges,
  settle,
  title,
  trigger,
  waitForClosed,
  waitForStep,
} from './fixtures'

function DetachedTour(props: { handle: any; rootProps?: Record<string, any> }) {
  const { handle, rootProps = {} } = props
  return (
    <div>
      <Page />
      <Tour.Trigger handle={handle} data-testid="detached" id="detached">
        Detached
      </Tour.Trigger>
      <Tour.Root steps={STEPS} handle={handle} {...rootProps}>
        <Tour.Portal>
          <Tour.Positioner>
            <Tour.Popup data-testid="popup">
              <Tour.Progress data-testid="progress" />
              <Tour.Close data-testid="close" />
            </Tour.Popup>
          </Tour.Positioner>
        </Tour.Portal>
      </Tour.Root>
    </div>
  )
}

/**
 * Tour.Trigger and the starting step: the Trigger's markup and `data-popup-open`, its press while
 * open, detached Triggers with `handle` and `Tour.createHandle()`, `Trigger.step`,
 * `actionsRef.start(id)`, and where an uncontrolled and a controlled tour start. Decisions 32, 33
 * and 34, and groups 1 and 2 of the Neutral test suite in `docs/design/log/tour.md`.
 */
describe('<Tour.Trigger />', () => {
  const { render } = createRenderer()

  describe('markup', () => {
    it('renders a button with type button and aria-haspopup dialog, and no aria-expanded or aria-controls', async () => {
      await render(<TourDemo />)
      expect(trigger().tagName).toBe('BUTTON')
      expect(trigger()).toHaveAttribute('type', 'button')
      expect(trigger()).toHaveAttribute('aria-haspopup', 'dialog')
      expect(trigger()).not.toHaveAttribute('aria-expanded')
      expect(trigger()).not.toHaveAttribute('aria-controls')
    })

    it('keeps no aria-expanded or aria-controls while the tour runs', async () => {
      const { user } = await render(<TourDemo />)
      await openTour(user)
      expect(trigger()).not.toHaveAttribute('aria-expanded')
      expect(trigger()).not.toHaveAttribute('aria-controls')
    })

    it('has data-popup-open while the tour runs and not after it closes', async () => {
      const { user } = await render(<TourDemo />)
      expect(trigger()).not.toHaveAttribute('data-popup-open')
      await openTour(user)
      expect(trigger()).toHaveAttribute('data-popup-open')
      await user.click(closeButton())
      await waitForClosed()
      expect(trigger()).not.toHaveAttribute('data-popup-open')
    })
  })

  describe('press', () => {
    it('opens the tour with trigger-press, the click and the Trigger as trigger', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<TourDemo rootProps={{ onOpenChange }} />)
      await openTour(user)
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      const [open, details] = onOpenChange.mock.calls[0]
      expect(open).toBe(true)
      expect(details.reason).toBe('trigger-press')
      expect(details.event.type).toBe('click')
      expect(details.trigger).toBe(trigger())
    })

    it('does nothing on a press while the tour runs', async () => {
      const onOpenChange = vi.fn()
      const onStepChange = vi.fn()
      const { user } = await render(<TourDemo rootProps={{ onOpenChange, onStepChange }} />)
      await openTour(user)
      await user.click(next())
      await waitForStep('2 of 3')
      onOpenChange.mockClear()
      onStepChange.mockClear()

      await fireEvent.click(trigger())
      await settle()
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(onStepChange).not.toHaveBeenCalled()
      expect(popup()).toBeInTheDocument()
      expect(title()).toHaveTextContent('Search')
    })

    it('does not open when disabled, and has data-disabled', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(
        <TourDemo rootProps={{ onOpenChange }} triggerProps={{ disabled: true }} />,
      )
      expect(trigger()).toHaveAttribute('data-disabled')
      await user.click(trigger())
      await settle()
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(queryPopup()).toBe(null)
    })

    it('returns focus to the Trigger when the tour it opened closes', async () => {
      const { user } = await render(<TourDemo />)
      await openTour(user)
      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
      await user.click(closeButton())
      await waitForClosed()
      await waitFor(() => {
        expect(trigger()).toHaveFocus()
      })
    })
  })

  describe('prop: handle', () => {
    it('opens the Root from a detached Trigger and returns focus to it', async () => {
      const handle = Tour.createHandle()
      const onOpenChange = vi.fn()
      const { user } = await render(<DetachedTour handle={handle} rootProps={{ onOpenChange }} />)
      const detached = screen.getByTestId('detached')
      expect(detached).toHaveAttribute('aria-haspopup', 'dialog')
      await user.click(detached)
      await waitForStep('1 of 3')
      expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
      expect(onOpenChange.mock.calls[0][1].trigger).toBe(detached)
      expect(detached).toHaveAttribute('data-popup-open')

      await user.click(closeButton())
      await waitForClosed()
      await waitFor(() => {
        expect(detached).toHaveFocus()
      })
    })

    it('opens with handle.open() and closes with handle.close(), both imperative-action', async () => {
      const handle = Tour.createHandle()
      const onOpenChange = vi.fn()
      await render(<DetachedTour handle={handle} rootProps={{ onOpenChange }} />)
      await act(async () => handle.open())
      await waitForStep('1 of 3')
      expect(onOpenChange.mock.calls[0][0]).toBe(true)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('imperative-action')

      await act(async () => handle.close())
      await waitForClosed()
      expect(onOpenChange.mock.calls[1][0]).toBe(false)
      expect(onOpenChange.mock.calls[1][1].reason).toBe('imperative-action')
    })

    it('opens with handle.open(triggerId) and treats that Trigger as the opener', async () => {
      const handle = Tour.createHandle()
      await render(<DetachedTour handle={handle} />)
      await act(async () => handle.open('detached'))
      await waitForStep('1 of 3')
      expect(screen.getByTestId('detached')).toHaveAttribute('data-popup-open')
    })
  })

  describe('the starting step', () => {
    it('starts at the Trigger step, calling onStepChange with trigger-press before onOpenChange', async () => {
      const { order, onStepChange, onOpenChange } = recordChanges()
      const { user } = await render(
        <TourDemo rootProps={{ onStepChange, onOpenChange }} triggerProps={{ step: 'two' }} />,
      )
      await openTour(user, '2 of 3')
      expect(title()).toHaveTextContent('Search')
      expect(order).toEqual(['step:two:trigger-press', 'open:true:trigger-press'])
      expect(onStepChange.mock.calls[0][1].index).toBe(1)
      expect(onStepChange.mock.calls[0][1].count).toBe(3)
    })

    it('starts at the id given to actionsRef.start, calling onStepChange with imperative-action before onOpenChange', async () => {
      const { order, onStepChange, onOpenChange } = recordChanges()
      const actionsRef = { current: null as any }
      await render(<TourDemo rootProps={{ onStepChange, onOpenChange, actionsRef }} />)
      await act(async () => actionsRef.current.start('three'))
      await waitForStep('3 of 3')
      expect(order).toEqual(['step:three:imperative-action', 'open:true:imperative-action'])
    })

    it('opens at the shown step with actionsRef.start() and no id, without onStepChange', async () => {
      const { order, onStepChange, onOpenChange } = recordChanges()
      const actionsRef = { current: null as any }
      await render(<TourDemo rootProps={{ onStepChange, onOpenChange, actionsRef }} />)
      await act(async () => actionsRef.current.start())
      await waitForStep('1 of 3')
      expect(order).toEqual(['open:true:imperative-action'])
    })

    it('does not call onStepChange when the Trigger step is the step already set', async () => {
      const { order, onStepChange, onOpenChange } = recordChanges()
      const { user } = await render(
        <TourDemo rootProps={{ onStepChange, onOpenChange }} triggerProps={{ step: 'one' }} />,
      )
      await openTour(user)
      expect(order).toEqual(['open:true:trigger-press'])
    })

    it('restarts an uncontrolled tour at defaultStep on every opening', async () => {
      const { order, onStepChange, onOpenChange } = recordChanges()
      const { user } = await render(
        <TourDemo rootProps={{ defaultStep: 'two', onStepChange, onOpenChange }} />,
      )
      await openTour(user, '2 of 3')
      await user.click(next())
      await waitForStep('3 of 3')
      await user.click(closeButton())
      await waitForClosed()
      order.length = 0

      await openTour(user, '2 of 3')
      expect(title()).toHaveTextContent('Search')
      expect(order).toEqual(['step:two:trigger-press', 'open:true:trigger-press'])
    })

    it('opens a controlled step as given', async () => {
      const onStepChange = vi.fn()
      const { user } = await render(<TourDemo rootProps={{ step: 'three', onStepChange }} />)
      await openTour(user, '3 of 3')
      expect(title()).toHaveTextContent('Settings')
      expect(onStepChange).not.toHaveBeenCalled()
    })

    it('tells a controlled step where a Trigger with a step starts', async () => {
      const onStepChange = vi.fn()
      const { user } = await render(
        <ControlledTour
          initialStep="three"
          onStepChange={onStepChange}
          triggerProps={{ step: 'two' }}
        />,
      )
      await openTour(user, '2 of 3')
      expect(onStepChange).toHaveBeenCalledTimes(1)
      expect(onStepChange.mock.calls[0][0]).toBe('two')
      expect(onStepChange.mock.calls[0][1].reason).toBe('trigger-press')
    })
  })
})
