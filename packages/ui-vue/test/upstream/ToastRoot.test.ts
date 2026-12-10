/**
 * Translation of the tests of `ToastRoot.test.tsx` that the neutral run cannot execute:
 * `ignores Escape when focus is in portaled content` portals a button with `ReactDOM.createPortal`
 * (a `Teleport` here). The swipe tests (Chromium only) call a synchronous `simulateSwipe` helper
 * and read the DOM on the next line, where React has rendered and finished the exit animation;
 * Vue renders in a microtask, so the translation flushes after the helper, and waits for a
 * dismissed toast to leave. Assertions are upstream's.
 */
import { describe, expect, it } from 'vitest'
import { Fragment, Teleport, defineComponent, h } from 'vue'
import { fireEvent as dispatch } from '@testing-library/dom'
import { Toast } from '../../src/toast'
import { act, flush, isJSDOM, render, screen, waitFor } from './helpers'

async function simulateSwipe(
  element: HTMLElement,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
) {
  dispatch.pointerDown(element, {
    clientX: startX,
    clientY: startY,
    button: 0,
    bubbles: true,
    pointerId: 1,
  })

  // Fire an initial move event close to the start to trigger the isFirstPointerMoveRef logic correctly.
  // This simulates the finger moving slightly before the main swipe movement is registered.
  const deltaX = Math.sign(endX - startX)
  const deltaY = Math.sign(endY - startY)

  dispatch.pointerMove(element, {
    clientX: startX + deltaX,
    clientY: startY + deltaY,
    bubbles: true,
    pointerId: 1,
  })

  // Fire the main move event to the end position.
  dispatch.pointerMove(element, { clientX: endX, clientY: endY, bubbles: true, pointerId: 1 })
  dispatch.pointerUp(element, { clientX: endX, clientY: endY, bubbles: true, pointerId: 1 })
  await flush()
}

function stubPointerCapture(element: HTMLElement) {
  Object.defineProperty(element, 'setPointerCapture', { configurable: true, value: () => {} })
  Object.defineProperty(element, 'releasePointerCapture', { configurable: true, value: () => {} })
}

const Button = defineComponent({
  setup() {
    const { add } = Toast.useToastManager()
    return () =>
      h(
        'button',
        {
          type: 'button',
          onClick() {
            add({
              title: 'title',
              description: 'description',
              actionProps: { id: 'action', children: 'action' },
            })
          },
        },
        'add',
      )
  },
})

describe('<Toast.Root />', () => {
  it('ignores Escape when focus is in portaled content', async () => {
    const PortalList = defineComponent({
      setup() {
        const manager = Toast.useToastManager()
        return () =>
          manager.toasts.map((toastItem) =>
            h(Toast.Root, { key: toastItem.id, toast: toastItem, 'data-testid': 'root' }, () => [
              h(Toast.Title, null, () => toastItem.title as string),
              h(Teleport, { to: document.body }, [
                h('button', { type: 'button', 'data-testid': 'portaled' }, 'portaled'),
              ]),
            ]),
          )
      },
    })

    const { user } = await render(() =>
      h(Toast.Provider, null, () => [h(Toast.Viewport, null, () => h(PortalList)), h(Button)]),
    )

    await user.click(screen.getByRole('button', { name: 'add' }))

    // The button is a child of the toast, so the key event bubbles to the
    // toast, but it lives outside the toast in the DOM and owns the Escape key.
    await act(async () => screen.getByTestId('portaled').focus())
    await user.keyboard('{Escape}')

    expect(screen.queryByTestId('root')).not.toBe(null)
  })

  describe.skipIf(isJSDOM)('swipe behavior', () => {
    const SwipeTestButton = defineComponent({
      setup() {
        const { add } = Toast.useToastManager()
        return () =>
          h(
            'button',
            {
              type: 'button',
              onClick() {
                add({ id: 'swipe-test-toast', title: 'Swipe Me', description: 'Swipe to dismiss' })
              },
            },
            'add toast',
          )
      },
    })

    function swipeTestToast(swipeDirection: any) {
      return defineComponent({
        setup() {
          const manager = Toast.useToastManager()
          return () =>
            manager.toasts.map((toastItem) =>
              h(
                Toast.Root,
                {
                  key: toastItem.id,
                  toast: toastItem,
                  'data-testid': 'toast-root',
                  swipeDirection,
                },
                () => [
                  h(Toast.Title, null, () => toastItem.title as string),
                  h(Toast.Description, null, () => toastItem.description as string),
                ],
              ),
            )
        },
      })
    }

    async function renderSwipeToast(swipeDirection: any) {
      const SwipeTestToast = swipeTestToast(swipeDirection)
      const result = await render(() =>
        h(Toast.Provider, null, () => [
          h(Toast.Viewport, null, () => h(SwipeTestToast)),
          h(SwipeTestButton),
        ]),
      )
      await result.user.click(screen.getByRole('button', { name: 'add toast' }))
      return result
    }

    it.each([
      ['down', 100, 100, 100, 150],
      ['left', 100, 100, 50, 100],
      ['right', 100, 100, 150, 100],
    ] as const)(
      'dismisses toast when swiped %s with its swipe direction',
      async (direction, startX, startY, endX, endY) => {
        await renderSwipeToast(direction)

        const toastElement = screen.getByTestId('toast-root')
        await simulateSwipe(toastElement, startX, startY, endX, endY)

        await waitFor(() => expect(screen.queryByTestId('toast-root')).toBe(null))
      },
    )

    it('allows swiping in multiple directions when specified', async () => {
      const { user } = await renderSwipeToast(['up', 'right'])

      const toastElement = screen.getByTestId('toast-root')

      // First test upward swipe
      await simulateSwipe(toastElement, 100, 100, 100, 50)

      await waitFor(() => expect(screen.queryByTestId('toast-root')).toBe(null))

      await user.click(screen.getByRole('button', { name: 'add toast' }))
      const secondToastElement = screen.getByTestId('toast-root')

      await simulateSwipe(secondToastElement, 100, 100, 150, 100)

      await waitFor(() => expect(screen.queryByTestId('toast-root')).toBe(null))
    })

    it('clears swipe state when re-adding a swipe-dismissed toast', async () => {
      const animationsDisabled = (globalThis as any).BASE_UI_ANIMATIONS_DISABLED
      ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false

      const App = defineComponent({
        setup() {
          const manager = Toast.useToastManager()
          return () =>
            h(Fragment, [
              h(
                'style',
                `
            [data-testid="toast-root"] {
              opacity: 1;
              transition: opacity 10s;
            }

            [data-testid="toast-root"][data-ending-style] {
              opacity: 0;
            }
          `,
              ),
              h(
                'button',
                {
                  type: 'button',
                  onClick: () => manager.add({ id: 'save', title: 'Saved', timeout: 0 }),
                },
                'add',
              ),
              h(Toast.Viewport, null, () =>
                manager.toasts.map((toastItem) =>
                  h(
                    Toast.Root,
                    {
                      key: toastItem.id,
                      toast: toastItem,
                      'data-testid': 'toast-root',
                      swipeDirection: 'right',
                    },
                    () => h(Toast.Title),
                  ),
                ),
              ),
            ])
        },
      })

      try {
        const { user } = await render(() => h(Toast.Provider, null, () => h(App)))

        await user.click(screen.getByRole('button', { name: 'add' }))
        const toastRoot = screen.getByTestId('toast-root')
        stubPointerCapture(toastRoot)

        await simulateSwipe(toastRoot, 100, 100, 160, 100)

        expect(toastRoot).toHaveAttribute('data-ending-style')
        expect(toastRoot).toHaveAttribute('data-swipe-direction', 'right')

        await user.click(screen.getByRole('button', { name: 'add' }))
        expect(screen.getByTestId('toast-root')).toBe(toastRoot)

        await waitFor(() => {
          expect(toastRoot).not.toHaveAttribute('data-starting-style')
        })
        await waitFor(() => {
          expect(toastRoot).not.toHaveAttribute('data-swipe-direction')
        })
        expect(toastRoot.style.getPropertyValue('--toast-swipe-movement-x')).toBe('0px')
        expect(toastRoot.style.getPropertyValue('--toast-swipe-movement-y')).toBe('0px')
      } finally {
        ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = animationsDisabled
      }
    })

    it('clears swipe state when a retained root is reused for another toast', async () => {
      const animationsDisabled = (globalThis as any).BASE_UI_ANIMATIONS_DISABLED
      ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = false

      const App = defineComponent({
        setup() {
          const manager = Toast.useToastManager()
          return () =>
            h(Fragment, [
              h(
                'style',
                `
              [data-testid^="root-"] {
                opacity: 1;
                transition: opacity 10s;
              }

              [data-testid^="root-"][data-ending-style] {
                opacity: 0;
              }
            `,
              ),
              h(
                'button',
                { type: 'button', onClick: () => manager.add({ title: 'Saved', timeout: 0 }) },
                'add',
              ),
              h(Toast.Viewport, null, () =>
                manager.toasts.map((toastItem, index) =>
                  h(
                    Toast.Root,
                    {
                      key: index,
                      toast: toastItem,
                      'data-testid': `root-${index}`,
                      swipeDirection: 'right',
                    },
                    () => h(Toast.Title),
                  ),
                ),
              ),
            ])
        },
      })

      try {
        const { user } = await render(() => h(Toast.Provider, null, () => h(App)))

        const addButton = screen.getByRole('button', { name: 'add' })
        await user.click(addButton)
        await user.click(addButton)
        await user.click(addButton)

        const swipedRoot = screen.getByTestId('root-1')
        stubPointerCapture(swipedRoot)

        await simulateSwipe(swipedRoot, 100, 100, 160, 100)
        expect(swipedRoot).toHaveAttribute('data-swipe-direction', 'right')

        // Index keys shift every retained root onto a different toast, so this root now
        // renders a toast that was never swiped.
        await user.click(addButton)
        expect(screen.getByTestId('root-1')).toBe(swipedRoot)

        await waitFor(() => {
          expect(swipedRoot).not.toHaveAttribute('data-swipe-direction')
        })
        expect(swipedRoot).not.toHaveAttribute('data-ending-style')
        expect(swipedRoot.style.getPropertyValue('--toast-swipe-movement-x')).toBe('0px')
        expect(swipedRoot.style.getPropertyValue('--toast-swipe-movement-y')).toBe('0px')
      } finally {
        ;(globalThis as any).BASE_UI_ANIMATIONS_DISABLED = animationsDisabled
      }
    })
  })
})
