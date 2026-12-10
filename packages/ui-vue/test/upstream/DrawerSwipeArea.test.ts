/**
 * Translation of `allows a later pointerless virtual click to dismiss when the release has no
 * click` of `DrawerSwipeArea.test.tsx`. Upstream mocks `isVirtualClick` of `utils/popups/event`,
 * the module of React's tree; the Vue adapter reads the one of `@hamur/ui-dom`, so the mock is
 * of that module. The assertions are upstream's.
 */
import { describe, expect, it, vi } from 'vitest'
import { Fragment, h } from 'vue'
import { createEvent } from '@testing-library/dom'
import { Drawer } from '../../src/drawer'
import { fireEvent, flush, render, screen, waitFor } from './helpers'

const eventUtilsMockState = vi.hoisted(() => ({ forceVirtualClick: false }))

vi.mock('@hamur/ui-dom/popups/event', async () => {
  const actual = await vi.importActual<typeof import('@hamur/ui-dom/popups/event')>(
    '@hamur/ui-dom/popups/event',
  )
  return {
    ...actual,
    isVirtualClick(...args: Parameters<typeof actual.isVirtualClick>) {
      return eventUtilsMockState.forceVirtualClick || actual.isVirtualClick(...args)
    },
  }
})

/** `fireEvent.<name>(target, init)` of @testing-library/react: create the event, dispatch, flush. */
const fire = (name: string, target: Element, init?: object) =>
  fireEvent(target, (createEvent as any)[name](target, init))

function createTouch(target: EventTarget, point: { clientX: number; clientY: number }) {
  if (typeof Touch === 'function') {
    return new Touch({ identifier: 1, target, ...point })
  }

  return point
}

async function swipeUpWithTouch(element: HTMLElement, startY: number, endY: number) {
  const start = { x: 10, y: startY }
  const end = { x: 10, y: endY }
  const stepY = start.y + (end.y === start.y ? 0 : Math.sign(end.y - start.y))

  await fire('touchStart', element, {
    bubbles: true,
    touches: [createTouch(element, { clientX: start.x, clientY: start.y })],
  })
  await fire('touchMove', element, {
    bubbles: true,
    touches: [createTouch(element, { clientX: start.x, clientY: stepY })],
  })
  await fire('touchMove', element, {
    bubbles: true,
    touches: [createTouch(element, { clientX: end.x, clientY: end.y })],
  })
  await fire('touchEnd', element, {
    bubbles: true,
    changedTouches: [createTouch(element, { clientX: end.x, clientY: end.y })],
  })
}

describe('<Drawer.SwipeArea />', () => {
  it('allows a later pointerless virtual click to dismiss when the release has no click', async () => {
    await render(() =>
      h(Fragment, [
        h('button', { type: 'button' }, 'Outside'),
        h(Drawer.Root, { modal: false }, () => [
          h(Drawer.SwipeArea, { 'data-testid': 'swipe-area' }),
          h(Drawer.Portal, null, () =>
            h(Drawer.Viewport, null, () =>
              h(Drawer.Popup, { 'data-testid': 'popup', initialFocus: false }, () => 'Drawer'),
            ),
          ),
        ]),
      ]),
    )

    await swipeUpWithTouch(screen.getByTestId('swipe-area'), 120, 40)
    expect(screen.getByTestId('popup')).toHaveAttribute('data-open', '')

    eventUtilsMockState.forceVirtualClick = true
    try {
      const virtualClick = new MouseEvent('click', { bubbles: true, detail: 1 })
      Object.defineProperty(virtualClick, 'pointerType', { value: '' })
      await fireEvent(screen.getByRole('button', { name: 'Outside' }), virtualClick)
      await flush()
    } finally {
      eventUtilsMockState.forceVirtualClick = false
    }

    await waitFor(() => {
      expect(screen.queryByTestId('popup')).toBe(null)
    })
  })
})
