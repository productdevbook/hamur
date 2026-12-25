import { expect, it } from 'vitest'
import { Drawer } from '@base-ui/react/drawer'
import { act, screen } from '@mui/internal-test-utils'
import { createRenderer, firePointer } from '#test-utils'

const { render } = createRenderer()

function height(element: HTMLElement | null, value: number) {
  if (element) Object.defineProperty(element, 'offsetHeight', { configurable: true, value })
}

it.each([
  { direction: 'up', delta: -100 },
  { direction: 'down', delta: 100 },
] as const)(
  'tracks the backdrop halfway to the next snap point going $direction',
  async ({ direction, delta }) => {
    await render(
      <Drawer.Root open snapPoints={['400px', '200px']} swipeDirection={direction}>
        <Drawer.Portal>
          <Drawer.Backdrop data-testid="backdrop" />
          <Drawer.Viewport data-testid="viewport" ref={(element) => height(element, 500)}>
            <Drawer.Popup data-testid="popup" ref={(element) => height(element, 400)} />
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>,
    )
    const popup = screen.getByTestId('popup')
    const backdrop = screen.getByTestId('backdrop')
    const original = document.elementFromPoint
    document.elementFromPoint = () => popup
    const pointer = { pointerType: 'mouse', pointerId: 1, button: 0, buttons: 1, clientX: 100 }
    try {
      await act(async () => {
        firePointer.down(popup, { ...pointer, clientY: 200, timeStamp: 1000 })
        firePointer.move(popup, { ...pointer, clientY: 200, timeStamp: 1010 })
        firePointer.move(popup, { ...pointer, clientY: 200 + delta, timeStamp: 1100 })
      })
      expect(backdrop.style.getPropertyValue('--drawer-swipe-progress')).toBe('0.5')
    } finally {
      document.elementFromPoint = original
      await act(async () => {
        firePointer.up(popup, { ...pointer, buttons: 0, clientY: 200 + delta, timeStamp: 1200 })
      })
    }
  },
)
