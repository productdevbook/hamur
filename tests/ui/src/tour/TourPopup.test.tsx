import { describe, expect, it, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import {
  TourDemo,
  backdrop,
  byId,
  closeButton,
  description,
  next,
  openTour,
  popup,
  progress,
  settle,
  steps,
  title,
  trigger,
  waitForClosed,
  waitForStep,
} from './fixtures'

/**
 * Tour.Popup and the parts that name it: the dialog role and its name and description, the
 * `labels.step` fallback, Tour.Progress, the attributes no part writes, Tour.Backdrop and
 * Tour.Spotlight hidden from assistive technology, and the focus on open, on every step change and
 * at the end. Decisions 11, 18, 19 and 44, the Popup, Title, Description, Progress and Backdrop
 * props, "Labels", "Modality" (focus), and groups 7 and 8 of the Neutral test suite in
 * `docs/design/log/tour.md`.
 */
describe('<Tour.Popup />', () => {
  const { render } = createRenderer()

  describe('ARIA', () => {
    it('renders role dialog with tabindex -1, named by the Title and described by the Description', async () => {
      const { user } = await render(<TourDemo />)
      await openTour(user)
      expect(popup()).toHaveAttribute('role', 'dialog')
      expect(popup()).toHaveAttribute('tabindex', '-1')
      expect(title().tagName).toBe('H2')
      expect(description().tagName).toBe('P')
      expect(title().id).not.toBe('')
      expect(description().id).not.toBe('')
      expect(popup()).toHaveAttribute('aria-labelledby', title().id)
      expect(popup()).toHaveAttribute('aria-describedby', description().id)
      expect(popup()).not.toHaveAttribute('aria-label')
      expect(screen.getByRole('dialog', { name: 'Welcome' })).toBe(popup())
    })

    it('labels the Popup with labels.step when no Title is rendered', async () => {
      const { user } = await render(<TourDemo title={false} />)
      await openTour(user)
      expect(popup()).toHaveAttribute('aria-label', 'Step 1 of 3')
      expect(popup()).not.toHaveAttribute('aria-labelledby')
      await user.click(next())
      await waitForStep('2 of 3')
      expect(popup()).toHaveAttribute('aria-label', 'Step 2 of 3')
    })

    it('fills a labels.step override', async () => {
      const { user } = await render(
        <TourDemo title={false} rootProps={{ labels: { step: 'Tip {current}/{total}' } }} />,
      )
      await openTour(user)
      expect(popup()).toHaveAttribute('aria-label', 'Tip 1/3')
    })

    it('writes no aria-describedby on the Popup without a Description', async () => {
      const { user } = await render(<TourDemo description={false} />)
      await openTour(user)
      expect(popup()).not.toHaveAttribute('aria-describedby')
    })

    it('writes no aria-live, aria-modal or role status anywhere, and no role alertdialog', async () => {
      const { user } = await render(<TourDemo />)
      await openTour(user)
      expect(document.querySelector('[aria-live]')).toBe(null)
      expect(document.querySelector('[aria-modal]')).toBe(null)
      expect(document.querySelector('[role="status"]')).toBe(null)
      expect(document.querySelector('[role="alertdialog"]')).toBe(null)
    })

    it('hides the Backdrop and the Spotlight from assistive technology', async () => {
      const { user } = await render(<TourDemo pageProps={{ sized: true }} />)
      await openTour(user)
      expect(backdrop()).toHaveAttribute('aria-hidden', 'true')
      expect(backdrop()).toHaveAttribute('role', 'presentation')
      await waitFor(() => {
        expect(screen.getByTestId('spotlight')).toHaveAttribute('aria-hidden', 'true')
      })
    })

    it('writes the Backdrop and Spotlight inline styles', async () => {
      const { user } = await render(<TourDemo pageProps={{ sized: true }} />)
      await openTour(user)
      expect(backdrop().style.position).toBe('fixed')
      expect(backdrop().style.userSelect).toBe('none')
      await waitFor(() => {
        expect(screen.getByTestId('spotlight').style.pointerEvents).toBe('none')
      })
      expect(screen.getByTestId('spotlight').style.position).toBe('fixed')
    })

    it('hides the Arrow from assistive technology', async () => {
      const { user } = await render(<TourDemo pageProps={{ sized: true }} />)
      await openTour(user)
      await waitFor(() => {
        expect(screen.getByTestId('arrow')).toHaveAttribute('aria-hidden', 'true')
      })
    })
  })

  describe('Tour.Progress', () => {
    it('renders a span with the progress text and data-first and data-last, and no role', async () => {
      const { user } = await render(<TourDemo />)
      await openTour(user)
      expect(progress().tagName).toBe('SPAN')
      expect(progress()).not.toHaveAttribute('role')
      expect(progress()).toHaveTextContent('1 of 3')
      expect(progress()).toHaveAttribute('data-first')
      expect(progress()).not.toHaveAttribute('data-last')
      await user.click(next())
      await user.click(next())
      await waitForStep('3 of 3')
      expect(progress()).toHaveAttribute('data-last')
      expect(progress()).not.toHaveAttribute('data-first')
    })

    it('fills a labels.progress override', async () => {
      const { user } = await render(
        <TourDemo rootProps={{ labels: { progress: '{current}/{total}' } }} />,
      )
      await user.click(trigger())
      await waitFor(() => {
        expect(progress()).toHaveTextContent('1/3')
      })
    })

    it('renders the app children instead of the label', async () => {
      const { user } = await render(<TourDemo progressProps={{ children: 'Custom progress' }} />)
      await user.click(trigger())
      await waitFor(() => {
        expect(progress()).toHaveTextContent('Custom progress')
      })
    })
  })

  describe('focus', () => {
    it('focuses the Popup on open', async () => {
      const { user } = await render(<TourDemo />)
      await openTour(user)
      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
    })

    it('focuses the Popup again after each step change', async () => {
      const { user } = await render(<TourDemo />)
      await openTour(user)
      await user.click(next())
      await waitForStep('2 of 3')
      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
      await user.click(next())
      await waitForStep('3 of 3')
      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
    })

    it("calls the Popup's initialFocus with { step, index } and focuses what it returns", async () => {
      const initialFocus = vi.fn(() => screen.getByTestId('close'))
      const { user } = await render(<TourDemo popupProps={{ initialFocus }} />)
      await openTour(user)
      await waitFor(() => {
        expect(closeButton()).toHaveFocus()
      })
      expect(initialFocus.mock.lastCall![1]).toMatchObject({
        index: 0,
        step: expect.objectContaining({ id: 'one' }),
      })

      await user.click(next())
      await waitForStep('2 of 3')
      await waitFor(() => {
        expect(initialFocus.mock.lastCall![1]).toMatchObject({
          index: 1,
          step: expect.objectContaining({ id: 'two' }),
        })
      })
      await waitFor(() => {
        expect(closeButton()).toHaveFocus()
      })
    })

    it("lets a step's initialFocus win over the Popup's", async () => {
      const popupInitialFocus = vi.fn(() => screen.getByTestId('close'))
      const { user } = await render(
        <TourDemo
          steps={steps({ two: { initialFocus: () => screen.getByTestId('skip') } })}
          popupProps={{ initialFocus: popupInitialFocus }}
        />,
      )
      await openTour(user)
      await waitFor(() => {
        expect(closeButton()).toHaveFocus()
      })
      popupInitialFocus.mockClear()

      await user.click(next())
      await waitForStep('2 of 3')
      await waitFor(() => {
        expect(screen.getByTestId('skip')).toHaveFocus()
      })
      expect(popupInitialFocus).not.toHaveBeenCalled()
    })

    it('returns focus to the element focused before actionsRef.start', async () => {
      const actionsRef = { current: null as any }
      const { user } = await render(<TourDemo rootProps={{ actionsRef }} />)
      await act(async () => byId('before').focus())
      await act(async () => actionsRef.current.start())
      await waitForStep('1 of 3')
      await waitFor(() => {
        expect(popup()).toHaveFocus()
      })
      await user.click(closeButton())
      await waitForClosed()
      await waitFor(() => {
        expect(byId('before')).toHaveFocus()
      })
    })

    it('does not return focus to body when the element focused before opening was removed', async () => {
      const actionsRef = { current: null as any }
      const { user, setProps } = await render(<TourDemo rootProps={{ actionsRef }} />)
      await act(async () => byId('target-three').focus())
      await act(async () => actionsRef.current.start())
      await waitForStep('1 of 3')
      await setProps({ pageProps: { hidden: ['target-three'] } })
      expect(screen.queryByTestId('target-three')).toBe(null)
      await user.click(closeButton())
      await waitForClosed()
      await settle()
      expect(document.activeElement).not.toBe(document.body)
      expect(document.activeElement!.isConnected).toBe(true)
    })
  })
})
