import { afterEach, describe, expect, it, vi } from 'vitest'
import { Carousel } from '@base-ui/react/carousel'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import {
  SINGLE,
  THREE,
  TestCarousel,
  next,
  offset,
  previous,
  reasons,
  recordScroll,
  root,
  slide,
  stubReducedMotion,
  untilMeasured,
  values,
  viewport,
  wait,
} from './fixtures'

/**
 * Carousel.Previous, Carousel.Next, Carousel.Value, the controlled `value`, `eventDetails`
 * (`page`, `pageCount`, `cancel()`), `actionsRef`, `loop`, pages with several slides per view,
 * `scrollBehavior`, RTL and vertical. Decisions 2, 3, 12 and 17 of `docs/design/log/carousel.md`;
 * 5.2 to 5.5 and 5.10 of `carousel-research.md`.
 */

describe('Carousel navigation', () => {
  const { render } = createRenderer()

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('Previous and Next', () => {
    it('are buttons named "Previous slide" and "Next slide"', async () => {
      await render(<TestCarousel />)
      expect(previous().tagName).toBe('BUTTON')
      expect(previous()).toHaveAttribute('type', 'button')
      expect(next()).toHaveAttribute('type', 'button')
      expect(screen.getByRole('button', { name: 'Previous slide' })).toBe(previous())
      expect(screen.getByRole('button', { name: 'Next slide' })).toBe(next())
    })

    it('keep the name their text or an aria-label gives them', async () => {
      await render(
        <Carousel.Root aria-label="Featured">
          <Carousel.Previous data-testid="previous">Back</Carousel.Previous>
          <Carousel.Next data-testid="next" aria-label="Forward" />
          <Carousel.Viewport>
            <Carousel.Slide>One</Carousel.Slide>
            <Carousel.Slide>Two</Carousel.Slide>
          </Carousel.Viewport>
        </Carousel.Root>,
      )
      expect(previous()).toHaveAccessibleName('Back')
      expect(next()).toHaveAccessibleName('Forward')
    })

    it('is disabled and focusable as Previous on the first page', async () => {
      await render(<TestCarousel />)
      expect(previous()).toHaveAttribute('aria-disabled', 'true')
      expect(previous()).toHaveAttribute('data-disabled')
      expect(previous()).not.toHaveAttribute('disabled')
      await act(async () => previous().focus())
      expect(document.activeElement).toBe(previous())
    })
  })

  describe('controlled value', () => {
    it('shows the controlled value without an event', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await render(
        <TestCarousel rootProps={{ value: 1, onValueChange, scrollBehavior: 'instant' }} />,
      )
      expect(slide(1)).toHaveAttribute('data-active')
      await setProps({ rootProps: { value: 3, onValueChange, scrollBehavior: 'instant' } })
      expect(slide(1)).not.toHaveAttribute('data-active')
      expect(slide(3)).toHaveAttribute('data-active')
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('prop: actionsRef', () => {
    it('scrollTo(index) sets the value with reason imperative-action', async () => {
      const onValueChange = vi.fn()
      const actionsRef: { current: any } = { current: null }
      await render(
        <TestCarousel rootProps={{ actionsRef, onValueChange, scrollBehavior: 'instant' }} />,
      )
      expect(slide(0)).toHaveAttribute('data-active')
      await act(async () => {
        actionsRef.current.scrollTo(3)
      })
      expect(values(onValueChange)).toEqual([3])
      expect(reasons(onValueChange)).toEqual(['imperative-action'])
      expect(slide(3)).toHaveAttribute('data-active')
    })
  })

  describe.skipIf(isJSDOM)('layout', () => {
    it('Next scrolls to the next page and selects its first slide; Previous goes back; both keep focus', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <TestCarousel rootProps={{ onValueChange, scrollBehavior: 'instant' }} />,
      )
      await untilMeasured()
      expect(slide(0)).toHaveAttribute('data-active')
      expect(offset()).toBe(0)

      await user.click(next())
      expect(values(onValueChange)).toEqual([1])
      expect(reasons(onValueChange)).toEqual(['next-press'])
      expect(slide(1)).toHaveAttribute('data-active')
      expect(slide(0)).not.toHaveAttribute('data-active')
      await waitFor(() => expect(offset()).toBe(SINGLE.slide))
      expect(document.activeElement).toBe(next())

      await user.click(previous())
      expect(values(onValueChange)).toEqual([1, 0])
      expect(reasons(onValueChange)).toEqual(['next-press', 'previous-press'])
      await waitFor(() => expect(offset()).toBe(0))
      expect(document.activeElement).toBe(previous())
    })

    it('presses Next with Enter and Space, keeping focus on it', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <TestCarousel rootProps={{ onValueChange, scrollBehavior: 'instant' }} />,
      )
      await untilMeasured()
      await act(async () => next().focus())
      await user.keyboard('{Enter}')
      await user.keyboard(' ')
      expect(values(onValueChange)).toEqual([1, 2])
      expect(document.activeElement).toBe(next())
    })

    it('handles no arrow keys on the Root, the controls or the slides', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <TestCarousel actions rootProps={{ onValueChange, scrollBehavior: 'instant' }} />,
      )
      await untilMeasured()
      await act(async () => next().focus())
      await user.keyboard('{ArrowRight}')
      await act(async () => screen.getByRole('button', { name: 'Action 1' }).focus())
      await user.keyboard('{ArrowRight}')
      await wait(100)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(slide(0)).toHaveAttribute('data-active')
      expect(offset()).toBe(0)
    })

    it('disables Previous on the first page and Next on the last, both focusable', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <TestCarousel count={3} rootProps={{ onValueChange, scrollBehavior: 'instant' }} />,
      )
      await untilMeasured()
      expect(previous()).toHaveAttribute('aria-disabled', 'true')
      expect(next()).not.toHaveAttribute('aria-disabled', 'true')
      await user.click(previous())
      expect(onValueChange).not.toHaveBeenCalled()

      await user.click(next())
      await user.click(next())
      expect(values(onValueChange)).toEqual([1, 2])
      expect(next()).toHaveAttribute('aria-disabled', 'true')
      expect(next()).toHaveAttribute('data-disabled')
      expect(next()).not.toHaveAttribute('disabled')
      expect(previous()).not.toHaveAttribute('aria-disabled', 'true')
      expect(document.activeElement).toBe(next())
      await user.click(next())
      expect(values(onValueChange)).toEqual([1, 2])
    })

    it('sets data-at-start and data-at-end on the Root', async () => {
      const { user } = await render(
        <TestCarousel count={2} rootProps={{ scrollBehavior: 'instant' }} />,
      )
      await untilMeasured()
      expect(root()).toHaveAttribute('data-at-start')
      expect(root()).not.toHaveAttribute('data-at-end')
      await user.click(next())
      await waitFor(() => expect(root()).toHaveAttribute('data-at-end'))
      expect(root()).not.toHaveAttribute('data-at-start')
    })

    it('with loop, disables neither control and Next on the last page goes to the first', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <TestCarousel
          count={3}
          rootProps={{ loop: true, onValueChange, scrollBehavior: 'instant' }}
        />,
      )
      await untilMeasured()
      expect(previous()).not.toHaveAttribute('aria-disabled', 'true')

      await user.click(previous())
      expect(values(onValueChange)).toEqual([2])
      expect(reasons(onValueChange)).toEqual(['previous-press'])
      await waitFor(() => expect(offset()).toBe(2 * SINGLE.slide))
      expect(next()).not.toHaveAttribute('aria-disabled', 'true')

      await user.click(next())
      expect(values(onValueChange)).toEqual([2, 0])
      expect(reasons(onValueChange)).toEqual(['previous-press', 'next-press'])
      await waitFor(() => expect(offset()).toBe(0))
    })

    it('with three slides in view, Next moves three slides and the last page is clamped to the end', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <TestCarousel
          count={7}
          layout={THREE}
          rootProps={{ onValueChange, scrollBehavior: 'instant' }}
        />,
      )
      await untilMeasured()
      await user.click(next())
      expect(values(onValueChange)).toEqual([3])
      await waitFor(() => expect(offset()).toBe(300))

      await user.click(next())
      expect(values(onValueChange)).toEqual([3, 6])
      // Seven 100px slides in 300px: the scroll range ends at 400, not at slide 7's 600.
      await waitFor(() => expect(offset()).toBe(400))
      expect(next()).toHaveAttribute('aria-disabled', 'true')
      expect(slide(6)).toHaveAttribute('data-active')
    })

    it('moves by a number slidesPerMove', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <TestCarousel rootProps={{ slidesPerMove: 2, onValueChange, scrollBehavior: 'instant' }} />,
      )
      await untilMeasured()
      await user.click(next())
      await user.click(next())
      expect(values(onValueChange)).toEqual([2, 4])
      await waitFor(() => expect(offset()).toBe(4 * SINGLE.slide))
      expect(next()).toHaveAttribute('aria-disabled', 'true')
    })

    it('passes page and pageCount in eventDetails', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <TestCarousel
          count={7}
          layout={THREE}
          rootProps={{ onValueChange, scrollBehavior: 'instant' }}
        />,
      )
      await untilMeasured()
      await user.click(next())
      expect(onValueChange.mock.calls[0][1].page).toBe(1)
      expect(onValueChange.mock.calls[0][1].pageCount).toBe(3)
      await user.click(next())
      expect(onValueChange.mock.calls[1][1].page).toBe(2)
      expect(onValueChange.mock.calls[1][1].pageCount).toBe(3)
    })

    it('keeps the value and does not scroll when a Next press is canceled', async () => {
      const onValueChange = vi.fn((_value: number, details: any) => details.cancel())
      const onValueChangeComplete = vi.fn()
      const { user } = await render(
        <TestCarousel
          rootProps={{ onValueChange, onValueChangeComplete, scrollBehavior: 'instant' }}
        />,
      )
      await untilMeasured()
      await user.click(next())
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][1].reason).toBe('next-press')
      await wait(200)
      expect(slide(0)).toHaveAttribute('data-active')
      expect(slide(1)).not.toHaveAttribute('data-active')
      expect(offset()).toBe(0)
      expect(onValueChangeComplete).not.toHaveBeenCalled()
    })

    it('calls onValueChangeComplete once the scroll a press started has settled', async () => {
      const onValueChange = vi.fn()
      const onValueChangeComplete = vi.fn()
      await render(<TestCarousel rootProps={{ onValueChange, onValueChangeComplete }} />)
      await untilMeasured()
      await fireEvent.click(next())
      expect(values(onValueChange)).toEqual([1])
      expect(onValueChangeComplete).not.toHaveBeenCalled()
      await waitFor(() => expect(onValueChangeComplete).toHaveBeenCalledTimes(1))
      expect(onValueChangeComplete.mock.calls[0][0]).toBe(1)
      expect(offset()).toBe(SINGLE.slide)
    })

    it('scrolls to a new controlled value', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await render(
        <TestCarousel rootProps={{ value: 0, onValueChange, scrollBehavior: 'instant' }} />,
      )
      await untilMeasured()
      expect(offset()).toBe(0)
      await setProps({ rootProps: { value: 3, onValueChange, scrollBehavior: 'instant' } })
      await waitFor(() => expect(offset()).toBe(3 * SINGLE.slide))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('starts at defaultValue without animation', async () => {
      const seen: number[] = []
      const listener = (event: Event) => {
        if ((event.target as HTMLElement).getAttribute?.('data-testid') === 'viewport') {
          seen.push((event.target as HTMLElement).scrollLeft)
        }
      }
      document.addEventListener('scroll', listener, true)
      await render(<TestCarousel rootProps={{ defaultValue: 2 }} />)
      await waitFor(() => expect(offset()).toBe(2 * SINGLE.slide))
      await wait(100)
      document.removeEventListener('scroll', listener, true)
      expect(seen.filter((position) => position > 0 && position < 2 * SINGLE.slide)).toEqual([])
      expect(slide(2)).toHaveAttribute('data-active')
    })

    it('scrolls to the target of actionsRef.scrollTo', async () => {
      const actionsRef: { current: any } = { current: null }
      await render(<TestCarousel rootProps={{ actionsRef, scrollBehavior: 'instant' }} />)
      await untilMeasured()
      await act(async () => {
        actionsRef.current.scrollTo(3)
      })
      await waitFor(() => expect(offset()).toBe(3 * SINGLE.slide))
    })

    it('in RTL, Next goes to the next slide in reading order', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <div dir="rtl">
            <TestCarousel rootProps={{ onValueChange, scrollBehavior: 'instant' }} />
          </div>
        </DirectionProvider>,
      )
      await untilMeasured()
      expect(previous()).toHaveAttribute('aria-disabled', 'true')
      await user.click(next())
      expect(values(onValueChange)).toEqual([1])
      // An RTL scroller's offsets run from 0 to negative values.
      await waitFor(() => expect(offset()).toBe(-SINGLE.slide))
      await waitFor(() => expect(slide(1)).toHaveAttribute('data-in-view'))
      expect(slide(0)).not.toHaveAttribute('data-in-view')
    })

    it('scrolls on the y axis when vertical', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <TestCarousel
          layout={{ viewport: 100, slide: 100 }}
          rootProps={{ orientation: 'vertical', onValueChange, scrollBehavior: 'instant' }}
        />,
      )
      await untilMeasured()
      await user.click(next())
      expect(values(onValueChange)).toEqual([1])
      await waitFor(() => expect(offset(true)).toBe(100))
      expect(viewport().scrollLeft).toBe(0)
    })

    it.each([
      { name: 'scrollBehavior="smooth" animates', reduce: false, behavior: 'smooth', jumps: false },
      { name: 'scrollBehavior="instant" jumps', reduce: false, behavior: 'instant', jumps: true },
      {
        name: 'reduced motion jumps despite "smooth"',
        reduce: true,
        behavior: 'smooth',
        jumps: true,
      },
    ])('$name', async ({ reduce, behavior, jumps }) => {
      stubReducedMotion(reduce)
      await render(<TestCarousel rootProps={{ scrollBehavior: behavior }} />)
      await untilMeasured()
      const scrolled = recordScroll(viewport())
      await fireEvent.click(next())
      await waitFor(() => expect(offset()).toBe(SINGLE.slide))
      scrolled.stop()
      const between = scrolled.seen.filter((position) => position > 0 && position < SINGLE.slide)
      expect(between.length === 0).toBe(jumps)
    })
  })

  describe('Carousel.Value', () => {
    it('is plain text, not a live region', async () => {
      await render(<TestCarousel value />)
      const value = screen.getByTestId('value')
      expect(value.tagName).toBe('SPAN')
      expect(value).not.toHaveAttribute('aria-live')
      expect(value).not.toHaveAttribute('role')
    })

    it.skipIf(isJSDOM)('shows "{page} of {pageCount}" with pages, not slides', async () => {
      const { user } = await render(
        <TestCarousel count={7} layout={THREE} value rootProps={{ scrollBehavior: 'instant' }} />,
      )
      await untilMeasured()
      expect(screen.getByTestId('value').textContent).toBe('1 of 3')
      await user.click(next())
      await waitFor(() => expect(screen.getByTestId('value').textContent).toBe('2 of 3'))
    })
  })
})
