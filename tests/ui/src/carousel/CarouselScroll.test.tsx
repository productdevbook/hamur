import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer, firePointer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import {
  PEEK,
  SINGLE,
  TestCarousel,
  clickLands,
  inertSlides,
  next,
  offset,
  reasons,
  recordAttribute,
  root,
  slide,
  slides,
  stubPointerCapture,
  untilMeasured,
  values,
  viewport,
  wait,
} from './fixtures'

/**
 * The Viewport as a native scroller: a user scroll settles into one change, a controlled value that
 * does not follow scrolls back, `aria-busy` and `data-scrolling` while moving, `inert` on slides
 * with no visible part (never on one holding focus), the Tab order that follows, and the opt-in
 * mouse drag. Decisions 1, 4, 9 and 11 of `docs/design/log/carousel.md`; 5.4, 5.5 and 5.10 of
 * `carousel-research.md`. All of it needs layout, so it runs in Chromium only.
 */

const SLIDE_IDS = (indexes: number[]) => indexes.map((index) => `slide-${index}`)

/**
 * A primary mouse press on `target`, moves `distances` to the inline start (scrolling forward),
 * a still pointer for half a second so the release has no velocity, then the release.
 */
async function drag(target: HTMLElement, distances: number[]) {
  const box = viewport().getBoundingClientRect()
  const x = box.left + 150
  const y = box.top + 50
  const init = { pointerType: 'mouse', pointerId: 1, isPrimary: true, button: 0 }
  let time = 100
  await act(async () => {
    firePointer.down(target, { ...init, buttons: 1, clientX: x, clientY: y, timeStamp: time })
  })
  for (const distance of distances) {
    time += 16
    // eslint-disable-next-line no-await-in-loop
    await act(async () => {
      firePointer.move(viewport(), {
        ...init,
        buttons: 1,
        clientX: x - distance,
        clientY: y,
        timeStamp: time,
      })
    })
  }
  const last = distances[distances.length - 1] ?? 0
  return {
    async still() {
      time += 500
      await act(async () => {
        firePointer.move(viewport(), {
          ...init,
          buttons: 1,
          clientX: x - last,
          clientY: y,
          timeStamp: time,
        })
      })
    },
    async release() {
      time += 10
      await act(async () => {
        firePointer.up(viewport(), {
          ...init,
          buttons: 0,
          clientX: x - last,
          clientY: y,
          timeStamp: time,
        })
      })
    },
  }
}

describe.skipIf(isJSDOM)('Carousel scrolling', () => {
  const { render } = createRenderer()

  describe('user scroll', () => {
    it('a user scroll that settles on slide 3 calls onValueChange(2) once with reason scroll, then onValueChangeComplete(2)', async () => {
      const onValueChange = vi.fn()
      const onValueChangeComplete = vi.fn()
      await render(<TestCarousel rootProps={{ onValueChange, onValueChangeComplete }} />)
      await untilMeasured()
      viewport().scrollTo({ left: 2 * SINGLE.slide, behavior: 'smooth' })
      await waitFor(() => expect(onValueChangeComplete).toHaveBeenCalled())
      expect(values(onValueChange)).toEqual([2])
      expect(reasons(onValueChange)).toEqual(['scroll'])
      expect(values(onValueChangeComplete)).toEqual([2])
      expect(onValueChange.mock.invocationCallOrder[0]).toBeLessThan(
        onValueChangeComplete.mock.invocationCallOrder[0],
      )
      expect(slide(2)).toHaveAttribute('data-active')
    })

    it('passes the page of a settled scroll in eventDetails', async () => {
      const onValueChange = vi.fn()
      await render(<TestCarousel count={5} layout={PEEK} rootProps={{ onValueChange }} />)
      await untilMeasured()
      // Every slide snaps with slidesPerMove="auto": the second slide (offset 100) is on the first page.
      viewport().scrollTo({ left: 100, behavior: 'instant' })
      await waitFor(() => expect(onValueChange).toHaveBeenCalled())
      expect(values(onValueChange)).toEqual([1])
      expect(onValueChange.mock.calls[0][1].page).toBe(0)
      expect(onValueChange.mock.calls[0][1].pageCount).toBe(3)
    })

    it('takes the first slide of the last page as the value at the end of the range', async () => {
      const onValueChange = vi.fn()
      await render(<TestCarousel count={5} layout={PEEK} rootProps={{ onValueChange }} />)
      await untilMeasured()
      // The scroll range of 250px of 100px slides ends at 250, before the fifth slide's 400.
      viewport().scrollTo({ left: 250, behavior: 'instant' })
      await waitFor(() => expect(onValueChange).toHaveBeenCalled())
      expect(values(onValueChange)).toEqual([4])
      expect(root()).toHaveAttribute('data-at-end')
    })

    it('stays on the slide an instant user scroll settles on', async () => {
      const onValueChangeComplete = vi.fn()
      await render(<TestCarousel rootProps={{ onValueChangeComplete }} />)
      await untilMeasured()
      expect(offset()).toBe(0)
      viewport().scrollTo({ left: 2 * SINGLE.slide, behavior: 'instant' })
      await waitFor(() => expect(onValueChangeComplete).toHaveBeenCalled())
      await wait(200)
      expect(offset()).toBe(2 * SINGLE.slide)
      expect(slide(2)).toHaveAttribute('data-active')
    })

    it('scrolls back when a controlled value does not follow', async () => {
      const onValueChange = vi.fn()
      await render(
        <TestCarousel rootProps={{ value: 0, onValueChange, scrollBehavior: 'instant' }} />,
      )
      await untilMeasured()
      viewport().scrollTo({ left: 2 * SINGLE.slide, behavior: 'instant' })
      await waitFor(() => expect(onValueChange).toHaveBeenCalled())
      expect(values(onValueChange)).toEqual([2])
      expect(reasons(onValueChange)).toEqual(['scroll'])
      await waitFor(() => expect(offset()).toBe(0))
      expect(slide(0)).toHaveAttribute('data-active')
    })

    it('scrolls back when the change of a user scroll is canceled', async () => {
      const onValueChange = vi.fn((_value: number, details: any) => details.cancel())
      await render(<TestCarousel rootProps={{ onValueChange, scrollBehavior: 'instant' }} />)
      await untilMeasured()
      viewport().scrollTo({ left: SINGLE.slide, behavior: 'instant' })
      await waitFor(() => expect(onValueChange).toHaveBeenCalled())
      await waitFor(() => expect(offset()).toBe(0))
      expect(slide(0)).toHaveAttribute('data-active')
    })

    it('sets aria-busy on the Viewport and data-scrolling on the Root while scrolling', async () => {
      const onValueChangeComplete = vi.fn()
      await render(<TestCarousel rootProps={{ onValueChangeComplete }} />)
      await untilMeasured()
      expect(viewport()).not.toHaveAttribute('aria-busy', 'true')
      const busy = recordAttribute(viewport(), 'aria-busy')
      const scrolling = recordAttribute(root(), 'data-scrolling')
      await fireEvent.click(next())
      await waitFor(() => expect(onValueChangeComplete).toHaveBeenCalled())
      await wait(50)
      busy.stop()
      scrolling.stop()
      expect(busy.seen).toContain('true')
      expect(scrolling.seen.some((value) => value !== null)).toBe(true)
      expect(viewport()).not.toHaveAttribute('aria-busy', 'true')
      expect(root()).not.toHaveAttribute('data-scrolling')
    })
  })

  describe('off-screen slides', () => {
    it('makes a slide with no part in view inert', async () => {
      await render(<TestCarousel count={3} />)
      await waitFor(() => expect(inertSlides()).toEqual(SLIDE_IDS([1, 2])))
      slides().forEach((element) => {
        expect(element).not.toHaveAttribute('aria-hidden')
      })
    })

    it('does not make a partly visible slide inert', async () => {
      await render(<TestCarousel count={5} layout={PEEK} />)
      // 250px of 100px slides: the third slide shows its first half.
      await waitFor(() => expect(inertSlides()).toEqual(SLIDE_IDS([3, 4])))
      expect(slide(2)).toHaveAttribute('data-in-view')
    })

    it('moves inert with the current slide once the scroll settles', async () => {
      const onValueChangeComplete = vi.fn()
      const { user } = await render(
        <TestCarousel count={3} rootProps={{ onValueChangeComplete, scrollBehavior: 'instant' }} />,
      )
      await untilMeasured()
      await waitFor(() => expect(inertSlides()).toEqual(SLIDE_IDS([1, 2])))
      await user.click(next())
      await waitFor(() => expect(onValueChangeComplete).toHaveBeenCalled())
      await waitFor(() => expect(inertSlides()).toEqual(SLIDE_IDS([0, 2])))
    })

    it('does not make a slide that holds focus inert until focus leaves it', async () => {
      const onValueChangeComplete = vi.fn()
      await render(<TestCarousel count={3} actions rootProps={{ onValueChangeComplete }} />)
      await untilMeasured()
      const action = screen.getByRole('button', { name: 'Action 1' })
      await act(async () => action.focus())
      viewport().scrollTo({ left: SINGLE.slide, behavior: 'instant' })
      await waitFor(() => expect(onValueChangeComplete).toHaveBeenCalled())
      await waitFor(() => expect(slide(1)).not.toHaveAttribute('inert'))
      expect(slide(0)).not.toHaveAttribute('inert')
      expect(document.activeElement).toBe(action)

      await act(async () => next().focus())
      await waitFor(() => expect(slide(0)).toHaveAttribute('inert'))
    })

    it('makes no slide inert with offscreenSlides="interactive"', async () => {
      const { user } = await render(
        <TestCarousel count={3} actions rootProps={{ offscreenSlides: 'interactive' }} />,
      )
      await untilMeasured()
      await waitFor(() => expect(slide(0)).toHaveAttribute('data-in-view'))
      expect(inertSlides()).toEqual([])
      await act(async () => screen.getByRole('button', { name: 'Action 1' }).focus())
      await user.keyboard('{Tab}')
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Action 2' }))
    })

    it('Tab from Next reaches the first focusable element of the current slide, never one in an off-screen slide', async () => {
      const onValueChangeComplete = vi.fn()
      const { user } = await render(
        <TestCarousel
          count={3}
          actions
          rootProps={{ onValueChangeComplete, scrollBehavior: 'instant' }}
        />,
      )
      // The browser's own Tab: user-event's moves to the next focusable element and ignores inert.
      const { userEvent: browserUser } = await import('vitest/browser')
      await untilMeasured()
      await waitFor(() => expect(inertSlides()).toEqual(SLIDE_IDS([1, 2])))
      await act(async () => next().focus())
      await act(async () => browserUser.keyboard('{Tab}'))
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Action 1' }))

      await user.click(next())
      await waitFor(() => expect(onValueChangeComplete).toHaveBeenCalled())
      await waitFor(() => expect(inertSlides()).toEqual(SLIDE_IDS([0, 2])))
      expect(document.activeElement).toBe(next())
      await act(async () => browserUser.keyboard('{Tab}'))
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Action 2' }))
    })

    it('in RTL, decides inert on normalized offsets', async () => {
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <div dir="rtl">
            <TestCarousel count={3} rootProps={{ scrollBehavior: 'instant' }} />
          </div>
        </DirectionProvider>,
      )
      await untilMeasured()
      await waitFor(() => expect(inertSlides()).toEqual(SLIDE_IDS([1, 2])))
      await user.click(next())
      await waitFor(() => expect(inertSlides()).toEqual(SLIDE_IDS([0, 2])))
    })
  })

  describe('prop: mouseDrag', () => {
    let restorePointerCapture: () => void

    beforeEach(() => {
      restorePointerCapture = stubPointerCapture()
    })

    afterEach(() => {
      restorePointerCapture()
    })

    it('a drag scrolls and settles on a snap with reason drag', async () => {
      const onValueChange = vi.fn()
      await render(<TestCarousel rootProps={{ mouseDrag: true, onValueChange }} />)
      await untilMeasured()
      const gesture = await drag(slide(0), [20, 80, 140])
      expect(offset()).toBe(140)
      expect(root()).toHaveAttribute('data-dragging')
      expect(viewport()).toHaveAttribute('data-dragging')
      expect(viewport().style.scrollSnapType).toBe('none')
      await gesture.still()
      await gesture.release()
      expect(viewport().style.scrollSnapType).toBe('x mandatory')
      await waitFor(() => expect(offset()).toBe(SINGLE.slide))
      await waitFor(() => expect(onValueChange).toHaveBeenCalled())
      expect(values(onValueChange)).toEqual([1])
      expect(reasons(onValueChange)).toEqual(['drag'])
      expect(root()).not.toHaveAttribute('data-dragging')
    })

    it('does not follow a link under a drag', async () => {
      await render(<TestCarousel links rootProps={{ mouseDrag: true }} />)
      await untilMeasured()
      const gesture = await drag(screen.getByTestId('link-0'), [20, 40, 60])
      await gesture.still()
      await gesture.release()
      expect(await clickLands(screen.getByTestId('link-0'))).toBe(false)
    })

    it('follows a link on a press without movement', async () => {
      await render(<TestCarousel links rootProps={{ mouseDrag: true }} />)
      await untilMeasured()
      const gesture = await drag(screen.getByTestId('link-0'), [])
      await gesture.release()
      expect(await clickLands(screen.getByTestId('link-0'))).toBe(true)
    })

    it('does not click where a drag is released outside the Viewport', async () => {
      await render(<TestCarousel around rootProps={{ mouseDrag: true }} />)
      await untilMeasured()
      const gesture = await drag(slide(0), [20, 80, 140])
      await gesture.still()
      await gesture.release()
      expect(await clickLands(screen.getByTestId('after'))).toBe(false)
    })

    it('restores snapping on pointercancel', async () => {
      await render(<TestCarousel rootProps={{ mouseDrag: true }} />)
      await untilMeasured()
      await drag(slide(0), [20, 80, 140])
      expect(viewport().style.scrollSnapType).toBe('none')
      await fireEvent.pointerCancel(viewport(), { pointerType: 'mouse', pointerId: 1 })
      expect(viewport().style.scrollSnapType).toBe('x mandatory')
      expect(root()).not.toHaveAttribute('data-dragging')
      await waitFor(() => expect(offset() % SINGLE.slide).toBe(0))
    })

    it('does nothing on a mouse drag without mouseDrag', async () => {
      const onValueChange = vi.fn()
      await render(<TestCarousel rootProps={{ onValueChange }} />)
      await untilMeasured()
      const gesture = await drag(slide(0), [20, 80, 140])
      expect(root()).not.toHaveAttribute('data-dragging')
      await gesture.still()
      await gesture.release()
      await wait(200)
      expect(offset()).toBe(0)
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })
})
