import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, waitFor } from '@mui/internal-test-utils'
import {
  Box,
  TourDemo,
  backdrop,
  byId,
  hole,
  next,
  nextFrame,
  openTour,
  popup,
  positioner,
  settle,
  waitForStep,
} from './fixtures'

const two = (first: Record<string, any>, second: Record<string, any> = {}) => [
  { id: 'one', target: '#box', ...first },
  { id: 'two', target: '#second', ...second },
]

function Scene() {
  return (
    <div>
      <Box id="box" />
      <Box id="second" style={{ left: '400px', top: '400px' }} />
    </div>
  )
}

/** A 300 by 200 scroll container with the target 100px down a 1000px column. */
function ScrollScene() {
  return (
    <div
      data-testid="scroller"
      style={{
        position: 'fixed',
        left: '100px',
        top: '100px',
        width: '300px',
        height: '200px',
        overflow: 'auto',
      }}
    >
      <div style={{ position: 'relative', height: '1000px' }}>
        <button
          type="button"
          id="box"
          data-testid="box"
          style={{
            position: 'absolute',
            left: '20px',
            top: '100px',
            width: '100px',
            height: '40px',
          }}
        >
          box
        </button>
      </div>
      <Box id="second" style={{ left: '600px', top: '400px' }} />
    </div>
  )
}

/** A page taller than the viewport with the target 2500px down. */
function TallScene(props: { style?: Record<string, string> }) {
  return (
    <div style={{ height: '4000px', position: 'relative' }}>
      <button
        type="button"
        id="box"
        data-testid="box"
        style={{
          position: 'absolute',
          left: '20px',
          top: '2500px',
          width: '100px',
          height: '40px',
          ...props.style,
        }}
      >
        box
      </button>
      <Box id="second" style={{ left: '400px', top: '100px' }} />
    </div>
  )
}

const rect = (element: Element) => element.getBoundingClientRect()
const inViewport = (element: Element) =>
  rect(element).top >= 0 && rect(element).bottom <= window.innerHeight

/**
 * The popup's placement and the scroll into view in a real layout: `data-side` and `data-align`,
 * a step's placement over the Positioner's, the offset off the hole, tracking through scroll and
 * resize, `data-anchor-hidden`, `data-instant`, a virtual target, and `scrollTarget`. Chromium
 * only. Decisions 25, 31 and 46, the Positioner props, "Scroll into view", and Chromium groups 4
 * and 5 of the Neutral test suite in `docs/design/log/tour.md`.
 */
describe.skipIf(isJSDOM)('Tour positioning', () => {
  const { render } = createRenderer()

  describe('placement', () => {
    it('writes data-side bottom and data-align center by default', async () => {
      const { user } = await render(<TourDemo steps={two({})} scene={<Scene />} />)
      await openTour(user, '1 of 2')
      await waitFor(() => {
        expect(positioner()).toHaveAttribute('data-side', 'bottom')
      })
      expect(positioner()).toHaveAttribute('data-align', 'center')
      expect(popup()).toHaveAttribute('data-side', 'bottom')
      expect(popup()).toHaveAttribute('data-align', 'center')
    })

    it("lets a step's side and align win over the Positioner's", async () => {
      const { user } = await render(
        <TourDemo
          steps={two({ side: 'top', align: 'start' })}
          scene={<Scene />}
          positionerProps={{
            side: 'right',
            align: 'end',
            collisionAvoidance: { side: 'none', align: 'none' },
          }}
        />,
      )
      await openTour(user, '1 of 2')
      await waitFor(() => {
        expect(positioner()).toHaveAttribute('data-side', 'top')
      })
      expect(positioner()).toHaveAttribute('data-align', 'start')
      expect(rect(positioner()).bottom).toBeLessThanOrEqual(rect(byId('box')).top)
    })

    it('uses the Positioner side when the step sets none', async () => {
      const { user } = await render(
        <TourDemo
          steps={two({})}
          scene={<Scene />}
          positionerProps={{ side: 'right', collisionAvoidance: { side: 'none', align: 'none' } }}
        />,
      )
      await openTour(user, '1 of 2')
      await waitFor(() => {
        expect(positioner()).toHaveAttribute('data-side', 'right')
      })
    })

    it('keeps the popup 12px off the target by default, beyond the 8px padding of the hole', async () => {
      const { user } = await render(<TourDemo steps={two({})} scene={<Scene />} />)
      await openTour(user, '1 of 2')
      await waitFor(() => {
        expect(rect(positioner()).top - rect(byId('box')).bottom).toBeCloseTo(12, 0)
      })
      expect(rect(positioner()).top).toBeGreaterThan(hole(backdrop()).y + hole(backdrop()).height)
    })

    it("lets a step's sideOffset and alignOffset win over the Positioner's", async () => {
      const { user } = await render(
        <TourDemo
          steps={two({ sideOffset: 30, align: 'start', alignOffset: 10 })}
          scene={<Scene />}
          positionerProps={{
            sideOffset: 4,
            alignOffset: 0,
            collisionAvoidance: { side: 'none', align: 'none' },
          }}
        />,
      )
      await openTour(user, '1 of 2')
      await waitFor(() => {
        expect(rect(positioner()).top - rect(byId('box')).bottom).toBeCloseTo(30, 0)
      })
      expect(rect(positioner()).left - rect(byId('box')).left).toBeCloseTo(10, 0)
    })

    it('anchors the popup and the hole to a virtual target', async () => {
      const virtual = {
        getBoundingClientRect: () => DOMRect.fromRect({ x: 300, y: 200, width: 50, height: 20 }),
      }
      const { user } = await render(<TourDemo steps={two({ target: virtual })} scene={<Scene />} />)
      await openTour(user, '1 of 2')
      await waitFor(() => {
        expect(hole(backdrop()).x).toBeCloseTo(292, 0)
      })
      expect(hole(backdrop()).y).toBeCloseTo(192, 0)
      expect(rect(positioner()).top).toBeCloseTo(232, 0)
      expect(positioner()).not.toHaveAttribute('data-centered')
    })
  })

  describe('tracking', () => {
    it('moves the hole and the popup with a target in a scrolled container, with data-instant', async () => {
      const { user } = await render(<TourDemo steps={two({})} scene={<ScrollScene />} />)
      await openTour(user, '1 of 2')
      await waitFor(() => {
        expect(hole(backdrop()).width).toBeCloseTo(116, 0)
      })
      await settle()
      expect(positioner()).not.toHaveAttribute('data-instant')
      const holeBefore = hole(backdrop()).y
      const popupBefore = rect(positioner()).top

      await act(async () => {
        byId('scroller').scrollTop = 50
      })
      await waitFor(() => {
        expect(hole(backdrop()).y).toBeCloseTo(holeBefore - 50, 0)
      })
      await waitFor(() => {
        expect(rect(positioner()).top).toBeCloseTo(popupBefore - 50, 0)
      })
      expect(positioner()).toHaveAttribute('data-instant')
      expect(byId('spotlight')).toHaveAttribute('data-instant')
    })

    it('drops data-instant on a step change', async () => {
      const { user } = await render(<TourDemo steps={two({})} scene={<ScrollScene />} />)
      await openTour(user, '1 of 2')
      await act(async () => {
        byId('scroller').scrollTop = 30
      })
      await waitFor(() => {
        expect(positioner()).toHaveAttribute('data-instant')
      })
      await user.click(next())
      await waitForStep('2 of 2')
      await settle()
      expect(positioner()).not.toHaveAttribute('data-instant')
    })

    it('follows a target that resizes', async () => {
      const { user } = await render(<TourDemo steps={two({})} scene={<Scene />} />)
      await openTour(user, '1 of 2')
      await waitFor(() => {
        expect(hole(backdrop()).width).toBeCloseTo(116, 0)
      })
      await act(async () => {
        byId('box').style.width = '160px'
      })
      await waitFor(() => {
        expect(hole(backdrop()).width).toBeCloseTo(176, 0)
      })
    })

    it('sets data-anchor-hidden when the target is scrolled out of its container', async () => {
      const { user } = await render(<TourDemo steps={two({})} scene={<ScrollScene />} />)
      await openTour(user, '1 of 2')
      await waitFor(() => {
        expect(hole(backdrop()).width).toBeCloseTo(116, 0)
      })
      expect(positioner()).not.toHaveAttribute('data-anchor-hidden')
      await act(async () => {
        byId('scroller').scrollTop = 600
      })
      await waitFor(() => {
        expect(positioner()).toHaveAttribute('data-anchor-hidden')
      })
    })
  })

  describe('scroll into view', () => {
    beforeEach(() => {
      window.scrollTo(0, 0)
    })
    afterEach(() => {
      window.scrollTo(0, 0)
      vi.restoreAllMocks()
    })

    it('scrolls an off-screen target into view', async () => {
      const actionsRef = { current: null as any }
      await render(<TourDemo steps={two({})} scene={<TallScene />} rootProps={{ actionsRef }} />)
      expect(inViewport(byId('box'))).toBe(false)
      await act(async () => actionsRef.current.start())
      await waitForStep('1 of 2')
      await waitFor(() => {
        expect(inViewport(byId('box'))).toBe(true)
      })
      await waitFor(() => {
        expect(hole(backdrop()).y).toBeCloseTo(rect(byId('box')).top - 8, 0)
      })
    })

    it('does not scroll with scrollTarget false', async () => {
      const actionsRef = { current: null as any }
      await render(
        <TourDemo
          steps={two({ scrollTarget: false })}
          scene={<TallScene />}
          rootProps={{ actionsRef }}
        />,
      )
      expect(inViewport(byId('box'))).toBe(false)
      await act(async () => actionsRef.current.start())
      await waitForStep('1 of 2')
      await settle()
      await nextFrame()
      expect(window.scrollY).toBe(0)
      expect(inViewport(byId('box'))).toBe(false)
    })

    it('passes a scrollTarget options object to scrollIntoView', async () => {
      const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView')
      const options = { block: 'center', inline: 'nearest' }
      const { user } = await render(
        <TourDemo steps={two({ scrollTarget: options })} scene={<TallScene />} />,
      )
      await openTour(user, '1 of 2')
      await waitFor(() => {
        expect(scrollIntoView).toHaveBeenCalledWith(options)
      })
      expect(scrollIntoView.mock.contexts).toContain(byId('box'))
      await waitFor(() => {
        expect(inViewport(byId('box'))).toBe(true)
      })
    })

    it('honours scroll-margin on the target', async () => {
      const { user } = await render(
        <TourDemo
          steps={two({ scrollTarget: { block: 'start' } })}
          scene={<TallScene style={{ scrollMarginTop: '100px' }} />}
        />,
      )
      await openTour(user, '1 of 2')
      await waitFor(() => {
        expect(rect(byId('box')).top).toBeCloseTo(100, 0)
      })
    })
  })
})
