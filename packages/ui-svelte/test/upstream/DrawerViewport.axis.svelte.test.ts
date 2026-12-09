// The `data-base-ui-swipe-ignore axis values` tests of upstream's `DrawerViewport.test.tsx`. Their
// `swipe` helper returns the results of `fireEvent.touchMove` synchronously, and the neutral run's
// `fireEvent` resolves after a flush; here each event is awaited and its result is collected.
import { fireEvent as domFireEvent } from '@testing-library/dom'
import { describe, expect, it, vi } from 'vitest'
import { Drawer } from '../../src/drawer'
import { flush, h, render, screen } from './helpers'

type Point = { clientX: number; clientY: number }

function createTouch(target: EventTarget, point: Point) {
  if (typeof Touch === 'function') {
    return new Touch({
      identifier: 1,
      target,
      ...point,
    })
  }

  return point
}

async function fire(
  type: 'touchStart' | 'touchMove' | 'touchEnd',
  target: Element,
  init: object,
): Promise<boolean> {
  const result = domFireEvent[type](target, init)
  await flush()
  return result
}

async function renderAxisDrawer(
  swipeDirection: 'down' | 'right',
  children: ReturnType<typeof h>,
  onOpenChange: (open: boolean, details: any) => void,
) {
  await render(() =>
    h(Drawer.Root, { open: true, onOpenChange, swipeDirection }, () =>
      h(Drawer.Portal, null, () => [
        h(Drawer.Backdrop, { 'data-testid': 'backdrop' }),
        h(Drawer.Viewport, null, () => h(Drawer.Popup, { 'data-testid': 'popup' }, () => children)),
      ]),
    ),
  )
}

async function swipe(target: HTMLElement, points: Point[]) {
  const originalElementFromPoint = document.elementFromPoint
  document.elementFromPoint = () => target

  try {
    await fire('touchStart', target, {
      touches: [createTouch(target, { clientX: 100, clientY: 100 })],
    })
    const results: boolean[] = []
    for (const point of points) {
      results.push(await fire('touchMove', target, { touches: [createTouch(target, point)] }))
    }
    return results
  } finally {
    document.elementFromPoint = originalElementFromPoint
  }
}

async function endSwipe(target: HTMLElement, point: Point) {
  await fire('touchEnd', target, { changedTouches: [createTouch(target, point)] })
}

describe('<Drawer.Viewport />', () => {
  describe('data-base-ui-swipe-ignore axis values', () => {
    it.each([
      ['down', 'y', { clientX: 100, clientY: 140 }],
      ['right', 'x', { clientX: 140, clientY: 100 }],
    ] as const)(
      'ignores %s touch swipes from elements with the drawer axis value "%s"',
      async (swipeDirection, axis, end) => {
        const handleOpenChange = vi.fn()
        await renderAxisDrawer(
          swipeDirection,
          h(
            'div',
            { 'data-testid': 'target', 'data-base-ui-swipe-ignore': axis },
            () => 'Carousel',
          ),
          handleOpenChange,
        )

        const target = screen.getByTestId('target')
        expect(await swipe(target, [end])).toEqual([true])
        expect(screen.getByTestId('backdrop')).not.toHaveAttribute('data-swiping')

        await endSwipe(target, end)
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
        await renderAxisDrawer(
          swipeDirection,
          h(
            'div',
            { 'data-testid': 'target', 'data-base-ui-swipe-ignore': axis },
            () => 'Carousel',
          ),
          handleOpenChange,
        )

        const target = screen.getByTestId('target')
        const popup = screen.getByTestId('popup')
        const handleTargetTouchMove = vi.fn()
        target.addEventListener('touchmove', handleTargetTouchMove)
        expect(await swipe(target, [ambiguous, crossAxis])).toEqual([true, true])
        expect(handleTargetTouchMove).toHaveBeenCalledTimes(2)
        expect(popup.style.getPropertyValue('--drawer-swipe-movement-x')).toBe('0px')
        expect(popup.style.getPropertyValue('--drawer-swipe-movement-y')).toBe('0px')

        await endSwipe(target, crossAxis)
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
                        style: kind === 'scrollable' ? 'overflow-x: auto' : undefined,
                      },
                      () => 'Carousel',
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
        expect(await swipe(target, [{ clientX: 103, clientY: 101 }, crossAxis])).toEqual([
          true,
          true,
        ])
        expect(screen.getByTestId('backdrop')).not.toHaveAttribute('data-swiping')
        expect(screen.getByTestId('popup')).not.toHaveAttribute('data-swiping')

        await endSwipe(target, crossAxis)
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
        await renderAxisDrawer(
          swipeDirection,
          h(
            'div',
            { 'data-testid': 'target', 'data-base-ui-swipe-ignore': axis },
            () => 'Carousel',
          ),
          handleOpenChange,
        )

        const target = screen.getByTestId('target')
        expect(await swipe(target, [...points])).toEqual([true, false, false])

        await endSwipe(target, points[2])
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
        h('div', { 'data-base-ui-swipe-ignore': 'true' }, () =>
          h('div', { 'data-testid': 'target', 'data-base-ui-swipe-ignore': 'x' }, () => 'Carousel'),
        ),
        handleOpenChange,
      )

      const target = screen.getByTestId('target')
      const end = { clientX: 100, clientY: 140 }
      expect(await swipe(target, [end])).toEqual([true])

      await endSwipe(target, end)
      await flush()

      expect(handleOpenChange).not.toHaveBeenCalled()
    })
  })
})
