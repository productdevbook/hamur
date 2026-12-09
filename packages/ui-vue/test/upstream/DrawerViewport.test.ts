/**
 * Translation of the tests of `DrawerViewport.test.tsx` that the neutral run cannot execute:
 * `swipe()` returns the results of `fireEvent.touchMove` (a boolean in React; here the neutral
 * `fireEvent` resolves after a flush, so the translation dispatches the events synchronously and
 * flushes afterwards), and the portaled descendant is a `Teleport` (React's `createPortal`).
 * Assertions are upstream's.
 */
import { describe, expect, it, vi } from 'vitest'
import { Teleport, h } from 'vue'
import { fireEvent as dispatch } from '@testing-library/dom'
import { Drawer } from '../../src/drawer'
import { flush, render, screen } from './helpers'

function createTouch(target: EventTarget, point: { clientX: number; clientY: number }) {
  if (typeof Touch === 'function') {
    return new Touch({ identifier: 1, target, ...point })
  }

  return point
}

function createNativeTouchMove(target: EventTarget, point: { clientX: number; clientY: number }) {
  const touchMove = new Event('touchmove', { bubbles: true, cancelable: true })
  Object.defineProperty(touchMove, 'touches', {
    value: [createTouch(target, point)],
    configurable: true,
  })
  return touchMove
}

describe('<Drawer.Viewport />', () => {
  describe('data-base-ui-swipe-ignore axis values', () => {
    type Point = { clientX: number; clientY: number }

    async function renderAxisDrawer(
      swipeDirection: 'down' | 'right',
      children: () => unknown,
      handleOpenChange: (open: boolean, details: any) => void,
      rootProps: Record<string, unknown> = {},
    ) {
      await render(() =>
        h(
          Drawer.Root,
          { open: true, onOpenChange: handleOpenChange, swipeDirection, ...rootProps },
          () =>
            h(Drawer.Portal, null, () => [
              h(Drawer.Backdrop, { 'data-testid': 'backdrop' }),
              h(Drawer.Viewport, null, () =>
                h(Drawer.Popup, { 'data-testid': 'popup' }, children as () => any),
              ),
            ]),
        ),
      )
    }

    function swipe(target: HTMLElement, points: Point[]) {
      const originalElementFromPoint = document.elementFromPoint
      document.elementFromPoint = () => target

      try {
        dispatch.touchStart(target, {
          touches: [createTouch(target, { clientX: 100, clientY: 100 })],
        })
        return points.map((point) =>
          dispatch.touchMove(target, { touches: [createTouch(target, point)] }),
        )
      } finally {
        document.elementFromPoint = originalElementFromPoint
      }
    }

    function endSwipe(target: HTMLElement, point: Point) {
      dispatch.touchEnd(target, { changedTouches: [createTouch(target, point)] })
    }

    const carousel = (axis?: string) => () =>
      h('div', { 'data-testid': 'target', 'data-base-ui-swipe-ignore': axis }, 'Carousel')

    it.each([
      ['down', 'y', { clientX: 100, clientY: 140 }],
      ['right', 'x', { clientX: 140, clientY: 100 }],
    ] as const)(
      'ignores %s touch swipes from elements with the drawer axis value "%s"',
      async (swipeDirection, axis, end) => {
        const handleOpenChange = vi.fn()
        await renderAxisDrawer(swipeDirection, carousel(axis), handleOpenChange)

        const target = screen.getByTestId('target')
        expect(swipe(target, [end])).toEqual([true])
        expect(screen.getByTestId('backdrop')).not.toHaveAttribute('data-swiping')

        endSwipe(target, end)
        await flush()

        expect(handleOpenChange).not.toHaveBeenCalled()
      },
    )

    it.each([
      ['down', 'x', { clientX: 103, clientY: 101 }, { clientX: 140, clientY: 104 }],
      ['right', 'y', { clientX: 101, clientY: 103 }, { clientX: 104, clientY: 140 }],
    ] as const)(
      'hands cross-axis drags in %s drawers to elements with the value "%s"',
      async (swipeDirection, axis, ambiguous, crossAxis) => {
        const handleOpenChange = vi.fn()
        await renderAxisDrawer(swipeDirection, carousel(axis), handleOpenChange)

        const target = screen.getByTestId('target')
        const popup = screen.getByTestId('popup')
        const handleTargetTouchMove = vi.fn()
        target.addEventListener('touchmove', handleTargetTouchMove)
        expect(swipe(target, [ambiguous, crossAxis])).toEqual([true, true])
        expect(handleTargetTouchMove).toHaveBeenCalledTimes(2)
        expect(popup.style.getPropertyValue('--drawer-swipe-movement-x')).toBe('0px')
        expect(popup.style.getPropertyValue('--drawer-swipe-movement-y')).toBe('0px')

        endSwipe(target, crossAxis)
        await flush()

        expect(handleOpenChange).not.toHaveBeenCalled()
      },
    )

    it.each(['marked', 'scrollable'] as const)(
      'does not swipe or settle snap points while a %s cross-axis target handles the drag',
      async (kind) => {
        const handleSnapPointChange = vi.fn()
        await render(() =>
          h(
            Drawer.Root,
            { open: true, snapPoints: [200, 360], onSnapPointChange: handleSnapPointChange },
            () =>
              h(Drawer.Portal, null, () => [
                h(Drawer.Backdrop, { 'data-testid': 'backdrop' }),
                h(Drawer.Viewport, null, () =>
                  h(Drawer.Popup, { 'data-testid': 'popup' }, () =>
                    h(
                      'div',
                      {
                        'data-testid': 'target',
                        'data-base-ui-swipe-ignore': kind === 'marked' ? 'x' : undefined,
                        style: kind === 'scrollable' ? { overflowX: 'auto' } : undefined,
                      },
                      'Carousel',
                    ),
                  ),
                ),
              ]),
          ),
        )

        const target = screen.getByTestId('target')
        if (kind === 'scrollable') {
          Object.defineProperty(target, 'scrollWidth', { value: 400, configurable: true })
          Object.defineProperty(target, 'clientWidth', { value: 100, configurable: true })
        }

        const crossAxis = { clientX: 140, clientY: 104 }
        expect(swipe(target, [{ clientX: 103, clientY: 101 }, crossAxis])).toEqual([true, true])
        expect(screen.getByTestId('backdrop')).not.toHaveAttribute('data-swiping')
        expect(screen.getByTestId('popup')).not.toHaveAttribute('data-swiping')

        endSwipe(target, crossAxis)
        await flush()

        expect(handleSnapPointChange).not.toHaveBeenCalled()
      },
    )

    it.each([
      [
        'down',
        'x',
        [
          { clientX: 101, clientY: 103 },
          { clientX: 102, clientY: 140 },
          { clientX: 102, clientY: 200 },
        ],
      ],
      [
        'right',
        'y',
        [
          { clientX: 103, clientY: 101 },
          { clientX: 140, clientY: 102 },
          { clientX: 200, clientY: 102 },
        ],
      ],
    ] as const)(
      'still swipes %s drawers from elements with the cross-axis value "%s"',
      async (swipeDirection, axis, points) => {
        const handleOpenChange = vi.fn()
        await renderAxisDrawer(swipeDirection, carousel(axis), handleOpenChange)

        const target = screen.getByTestId('target')
        expect(swipe(target, [...points])).toEqual([true, false, false])

        endSwipe(target, points[2])
        await flush()

        expect(handleOpenChange).toHaveBeenCalledTimes(1)
        expect(handleOpenChange.mock.calls[0][0]).toBe(false)
        expect(handleOpenChange.mock.calls[0][1].reason).toBe('swipe')
      },
    )

    it('keeps an ancestor that ignores all directions in effect over a nested axis value', async () => {
      const handleOpenChange = vi.fn()
      await renderAxisDrawer(
        'down',
        () =>
          h('div', { 'data-base-ui-swipe-ignore': '' }, [
            h('div', { 'data-testid': 'target', 'data-base-ui-swipe-ignore': 'x' }, 'Carousel'),
          ]),
        handleOpenChange,
      )

      const target = screen.getByTestId('target')
      const end = { clientX: 100, clientY: 140 }
      expect(swipe(target, [end])).toEqual([true])

      endSwipe(target, end)
      await flush()

      expect(handleOpenChange).not.toHaveBeenCalled()
    })
  })

  it('does not prevent native touch scrolling in portaled descendants', async () => {
    const portalContainer = document.createElement('div')
    document.body.append(portalContainer)

    await render(() =>
      h(Drawer.Root, { open: true }, () =>
        h(Drawer.Portal, null, () =>
          h(Drawer.Viewport, null, () =>
            h(Drawer.Popup, null, () => [
              h(Drawer.Content, null, () => 'Content'),
              h(Teleport, { to: portalContainer }, [
                h('div', { 'data-testid': 'portaled-popup' }, 'Portaled popup'),
              ]),
            ]),
          ),
        ),
      ),
    )

    const portaledPopup = screen.getByTestId('portaled-popup')
    const originalElementFromPoint = document.elementFromPoint
    document.elementFromPoint = () => portaledPopup

    try {
      dispatch.touchStart(portaledPopup, {
        touches: [createTouch(portaledPopup, { clientX: 0, clientY: 0 })],
      })

      const touchMove = createNativeTouchMove(portaledPopup, { clientX: 0, clientY: 40 })
      portaledPopup.dispatchEvent(touchMove)

      expect(touchMove.defaultPrevented).toBe(false)
    } finally {
      document.elementFromPoint = originalElementFromPoint
      portalContainer.remove()
    }
  })
})
