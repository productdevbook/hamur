import { createSignal, flush, Show } from 'solid-js'
import { fireEvent, render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { Drawer } from '../src/drawer'

/** Polls until `condition` holds. */
async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    flush()
  }
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

type Point = { clientX: number; clientY: number }

function createTouch(target: EventTarget, point: Point) {
  return typeof Touch === 'function' ? new Touch({ identifier: 1, target, ...point }) : point
}

function setHeight(element: HTMLElement, value: number) {
  Object.defineProperty(element, 'offsetHeight', { configurable: true, value })
}

/** Starts a touch on `target` at (100, 100) and moves it through `points`, hit testing `target`. */
function touchSwipe(target: HTMLElement, points: Point[]) {
  const originalElementFromPoint = document.elementFromPoint
  document.elementFromPoint = () => target
  try {
    fireEvent.touchStart(target, { touches: [createTouch(target, { clientX: 100, clientY: 100 })] })
    for (const point of points) {
      fireEvent.touchMove(target, { touches: [createTouch(target, point)] })
    }
    flush()
  } finally {
    document.elementFromPoint = originalElementFromPoint
  }
}

describe('Solid Drawer', () => {
  it('opens from the trigger as a dialog with the swipe direction and closes from Close', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(() => (
      <Drawer.Root onOpenChange={onOpenChange}>
        <Drawer.Trigger data-testid="trigger">Open</Drawer.Trigger>
        <Drawer.Portal>
          <Drawer.Backdrop data-testid="backdrop" />
          <Drawer.Viewport data-testid="viewport">
            <Drawer.Popup data-testid="popup">
              <Drawer.Title>Title</Drawer.Title>
              <Drawer.Close data-testid="close">Close</Drawer.Close>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))
    expect(byId('popup')).toBe(null)

    await user.click(byId('trigger')!)
    await until(() => byId('popup') != null)
    const popup = byId('popup')!
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.getAttribute('data-swipe-direction')).toBe('down')
    expect(popup.style.getPropertyValue('--drawer-swipe-progress')).toBe('0')
    expect(byId('trigger')!.hasAttribute('data-popup-open')).toBe(true)

    await user.click(byId('close')!)
    await until(() => byId('popup') == null)
    expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
  })

  it.each([
    { name: 'ignores a swipe along the drawer axis', axis: 'y', swiping: false },
    { name: 'still swipes from a cross-axis value', axis: 'x', swiping: true },
  ])('data-base-ui-swipe-ignore: $name', ({ axis, swiping }) => {
    render(() => (
      <Drawer.Root open swipeDirection="down">
        <Drawer.Portal>
          <Drawer.Backdrop data-testid="backdrop" />
          <Drawer.Viewport>
            <Drawer.Popup data-testid="popup">
              <div data-testid="target" data-base-ui-swipe-ignore={axis}>
                Carousel
              </div>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))
    flush()
    expect(byId('backdrop')!.hasAttribute('data-swiping')).toBe(false)

    touchSwipe(byId('target')!, [{ clientX: 100, clientY: 140 }])

    expect(byId('backdrop')!.hasAttribute('data-swiping')).toBe(swiping)
  })

  it('keeps inline style written by others when its own style changes', async () => {
    const [childOpen, setChildOpen] = createSignal(false)
    render(() => (
      <Drawer.Root open>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup data-testid="parent-popup">
              <Drawer.Root open={childOpen()}>
                <Drawer.Portal>
                  <Drawer.Viewport>
                    <Drawer.Popup data-testid="child-popup">Child</Drawer.Popup>
                  </Drawer.Viewport>
                </Drawer.Portal>
              </Drawer.Root>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))
    flush()
    const parent = byId('parent-popup')!
    expect(parent.style.getPropertyValue('--nested-drawers')).toBe('0')
    parent.style.width = '200px'

    setChildOpen(true)
    await until(() => parent.style.getPropertyValue('--nested-drawers') === '1')

    expect(parent.style.getPropertyValue('--nested-drawers')).toBe('1')
    expect(parent.style.width).toBe('200px')
  })

  it('settles without closing when the popup unmounts during a swipe', async () => {
    const onOpenChange = vi.fn()
    const [showPopup, setShowPopup] = createSignal(true)
    render(() => (
      <Drawer.Root
        open
        onOpenChange={onOpenChange}
        snapPoints={['100px', '200px']}
        swipeDirection="down"
      >
        <Drawer.Portal>
          <Drawer.Backdrop data-testid="backdrop" />
          <Drawer.Viewport data-testid="viewport" ref={(element) => setHeight(element, 400)}>
            <Show when={showPopup()}>
              <Drawer.Popup data-testid="popup" ref={(element) => setHeight(element, 300)}>
                Drawer
              </Drawer.Popup>
            </Show>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))
    flush()
    const viewport = byId('viewport')!
    const popup = byId('popup')!
    const originalElementFromPoint = document.elementFromPoint
    document.elementFromPoint = () => popup
    const pointer = { pointerId: 1, pointerType: 'mouse', clientX: 0 }
    try {
      fireEvent.pointerDown(viewport, { ...pointer, button: 0, buttons: 1, clientY: 0 })
      fireEvent.pointerMove(viewport, { ...pointer, buttons: 1, clientY: 20 })
      flush()
      expect(byId('backdrop')!.hasAttribute('data-swiping')).toBe(true)

      setShowPopup(false)
      flush()
      await Promise.resolve()
      fireEvent.pointerMove(viewport, { ...pointer, buttons: 1, clientY: 30 })
      fireEvent.pointerUp(viewport, { ...pointer, clientY: 30 })
      flush()
    } finally {
      document.elementFromPoint = originalElementFromPoint
    }

    expect(byId('backdrop')!.hasAttribute('data-swiping')).toBe(false)
    expect(onOpenChange).not.toHaveBeenCalled()
  })
})
