import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Drawer, createDrawerHandle } from '../src/drawer'
import type { DrawerOpenChangeEvent, DrawerSnapPointChangeEvent } from '../src/drawer'
import { isJSDOM, render, screen, waitFor } from './helpers'

const TEMPLATE = `
  <ng-container hamurDrawerProvider>
    <div hamurDrawerIndentBackground data-testid="indent-background"></div>
    <div hamurDrawerIndent data-testid="indent">Page</div>
    <ng-container hamurDrawerRoot [open]="open()" [defaultOpen]="defaultOpen" [modal]="false"
      [swipeDirection]="swipeDirection" [snapPoints]="snapPoints"
      (openChange)="onOpenChange($event)" (snapPointChange)="onSnapPointChange($event)">
      <button hamurDrawerTrigger data-testid="trigger">Open</button>
      <div hamurDrawerSwipeArea data-testid="swipe-area"></div>
      <ng-template hamurDrawerPortal>
        <div hamurDrawerBackdrop data-testid="backdrop"></div>
        <div hamurDrawerViewport data-testid="viewport">
          <div hamurDrawerPopup data-testid="popup">
            <h2 hamurDrawerTitle>Title</h2>
            <p hamurDrawerDescription>Description</p>
            <div hamurDrawerContent data-testid="content">
              <div data-testid="plain">Plain</div>
              <div data-testid="ignore-y" data-base-ui-swipe-ignore="y">Carousel</div>
              <div data-testid="ignore-x" data-base-ui-swipe-ignore="x">Carousel</div>
              <div data-base-ui-swipe-ignore>
                <div data-testid="ignore-all" data-base-ui-swipe-ignore="x">Carousel</div>
              </div>
            </div>
            <button hamurDrawerClose data-testid="close">Close</button>
          </div>
        </div>
      </ng-template>
    </ng-container>
  </ng-container>
`

function create(
  options: {
    defaultOpen?: boolean
    swipeDirection?: 'down' | 'up' | 'left' | 'right'
    snapPoints?: (number | string)[]
  } = {},
) {
  const onOpenChange = vi.fn()
  const onSnapPointChange = vi.fn()
  @Component({ imports: [Drawer], template: TEMPLATE })
  class Host {
    open = signal<boolean | undefined>(undefined)
    defaultOpen = options.defaultOpen ?? false
    swipeDirection = options.swipeDirection ?? 'down'
    snapPoints = options.snapPoints
    onOpenChange = (event: DrawerOpenChangeEvent) => onOpenChange(event.open, event.details)
    onSnapPointChange = (
      event: Omit<DrawerSnapPointChangeEvent, 'details'> & { details: unknown },
    ) => onSnapPointChange(event.snapPoint, event.details)
  }
  return { Host, onOpenChange, onSnapPointChange }
}

describe('Drawer smoke', () => {
  it('opens through the trigger and closes through the close button', async () => {
    const { Host, onOpenChange } = create()
    const { user } = await render(Host)
    expect(screen.queryByTestId('popup')).toBe(null)
    const trigger = screen.getByTestId('trigger')
    await user.click(trigger)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(onOpenChange).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ reason: 'trigger-press' }),
    )
    const popup = screen.getByTestId('popup')
    expect(popup).toHaveAttribute('role', 'dialog')
    expect(popup).toHaveAttribute('data-swipe-direction', 'down')
    expect(popup).toHaveAttribute('data-open')
    expect(popup.getAttribute('aria-labelledby')).toBe(screen.getByText('Title').id)
    expect(popup.getAttribute('aria-describedby')).toBe(screen.getByText('Description').id)
    expect(screen.getByTestId('viewport')).toHaveAttribute('role', 'presentation')
    expect(screen.getByTestId('backdrop')).toHaveAttribute('data-open')
    expect(screen.getByTestId('content')).toHaveAttribute('data-drawer-content')
    expect(popup.style.getPropertyValue('--drawer-snap-point-offset')).toBe('0px')
    expect(popup.style.getPropertyValue('--drawer-swipe-strength')).toBe('1')
    expect(popup.closest('[data-base-ui-portal]')?.parentElement).toBe(document.body)

    await user.click(screen.getByTestId('close'))
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'close-press' }),
    )
  })

  it('marks the indent as active while a drawer is open', async () => {
    const { Host } = create()
    const { user } = await render(Host)
    const indent = screen.getByTestId('indent')
    const background = screen.getByTestId('indent-background')
    expect(indent).toHaveAttribute('data-inactive')
    expect(background).toHaveAttribute('data-inactive')
    expect(indent.style.getPropertyValue('--drawer-swipe-progress')).toBe('0')

    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(indent).toHaveAttribute('data-active'))
    expect(background).toHaveAttribute('data-active')

    await user.click(screen.getByTestId('close'))
    await waitFor(() => expect(indent).toHaveAttribute('data-inactive'))
  })

  it('renders the swipe area as a presentational, hidden element', async () => {
    const { Host } = create()
    await render(Host)
    const area = screen.getByTestId('swipe-area')
    expect(area).toHaveAttribute('role', 'presentation')
    expect(area).toHaveAttribute('aria-hidden', 'true')
    expect(area).toHaveAttribute('data-closed')
    expect(area).toHaveAttribute('data-swipe-direction', 'up')
  })

  it('stops composite keys inside the popup, in the DOM', async () => {
    const { Host } = create({ defaultOpen: true })
    await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    // React events bubble from a portal to its React parent, so upstream's test listens on a
    // parent; here the portal element is in the body and the DOM decides.
    const onKeyDown = vi.fn()
    document.body.addEventListener('keydown', onKeyDown)
    try {
      const popup = screen.getByTestId('popup')
      popup.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
      expect(onKeyDown).not.toHaveBeenCalled()
      popup.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
      expect(onKeyDown).toHaveBeenCalledTimes(1)
    } finally {
      document.body.removeEventListener('keydown', onKeyDown)
    }
  })

  it('reports each of two clicks on the trigger in one task, the second from the first state', async () => {
    const { Host, onOpenChange } = create()
    await render(Host)
    const trigger = screen.getByTestId('trigger')
    trigger.click()
    trigger.click()
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledTimes(2))
    expect(onOpenChange.mock.calls.map((call) => call[0])).toEqual([true, false])
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('resets the snap point to the default when the drawer closes, and reports it', async () => {
    const { Host, onSnapPointChange } = create({
      defaultOpen: true,
      snapPoints: ['148px', '355px'],
    })
    const { user } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    await user.click(screen.getByTestId('close'))
    await waitFor(() => expect(onSnapPointChange).toHaveBeenCalled())
    expect(onSnapPointChange).toHaveBeenLastCalledWith(
      '148px',
      expect.objectContaining({ reason: 'close-press' }),
    )
  })

  it('opens and closes through a handle', async () => {
    const handle = createDrawerHandle<number>()
    @Component({
      imports: [Drawer],
      template: `
        <button hamurDrawerTrigger [handle]="handle" id="detached">Open</button>
        <ng-container hamurDrawerRoot [handle]="handle">
          <ng-template hamurDrawerPortal>
            <div hamurDrawerViewport>
              <div hamurDrawerPopup data-testid="popup">Drawer</div>
            </div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {
      handle = handle
    }
    await render(Host)
    handle.open('detached')
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    expect(handle.isOpen).toBe(true)
    handle.close()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('counts a nested drawer on the parent popup', async () => {
    @Component({
      imports: [Drawer],
      template: `
        <ng-container hamurDrawerRoot [open]="true">
          <ng-template hamurDrawerPortal>
            <div hamurDrawerViewport>
              <div hamurDrawerPopup data-testid="parent">
                <ng-container hamurDrawerRoot [open]="childOpen()">
                  <ng-template hamurDrawerPortal>
                    <div hamurDrawerViewport>
                      <div hamurDrawerPopup data-testid="child">Child</div>
                    </div>
                  </ng-template>
                </ng-container>
              </div>
            </div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {
      childOpen = signal(false)
    }
    const { component, flush } = await render(Host)
    const parent = await waitFor(() => screen.getByTestId('parent'))
    expect(parent).not.toHaveAttribute('data-nested-drawer-open')
    component.childOpen.set(true)
    await flush()
    await waitFor(() => expect(parent).toHaveAttribute('data-nested-drawer-open'))
    expect(parent.style.getPropertyValue('--nested-drawers')).toBe('1')
    component.childOpen.set(false)
    await flush()
    await waitFor(() => expect(parent).not.toHaveAttribute('data-nested-drawer-open'))
  })
})

/**
 * Translates the `data-base-ui-swipe-ignore axis values` tests of `DrawerViewport.test.tsx`: they
 * read the results of `fireEvent.touchMove` synchronously, which are promises here, so the events
 * are dispatched natively (`dispatchEvent` returns `false` for a prevented event).
 */
describe.skipIf(!isJSDOM)('Drawer swipe ignore axis values', () => {
  const touch = (clientX: number, clientY: number) => ({
    identifier: 1,
    clientX,
    clientY,
    target: document.body,
  })

  function dispatchTouch(target: Element, type: string, point: { x: number; y: number }) {
    const event = new Event(type, { bubbles: true, cancelable: true })
    const list = [touch(point.x, point.y)]
    Object.defineProperty(event, type === 'touchend' ? 'changedTouches' : 'touches', {
      value: list,
    })
    if (type !== 'touchend') {
      Object.defineProperty(event, 'changedTouches', { value: list })
    }
    return target.dispatchEvent(event)
  }

  function swipe(target: Element, points: { x: number; y: number }[]) {
    const original = document.elementFromPoint
    document.elementFromPoint = () => target
    try {
      dispatchTouch(target, 'touchstart', { x: 100, y: 100 })
      return points.map((point) => dispatchTouch(target, 'touchmove', point))
    } finally {
      document.elementFromPoint = original
    }
  }

  async function open(direction: 'down' | 'right') {
    const { Host, onOpenChange } = create({ defaultOpen: true, swipeDirection: direction })
    await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    return onOpenChange
  }

  it.each([
    { direction: 'down', axis: 'ignore-y', end: { x: 100, y: 140 } },
    { direction: 'right', axis: 'ignore-x', end: { x: 140, y: 100 } },
  ] as const)(
    'ignores $direction touch swipes from elements with the drawer axis value',
    async ({ direction, axis, end }) => {
      const onOpenChange = await open(direction)
      const target = screen.getByTestId(axis)
      expect(swipe(target, [end])).toEqual([true])
      expect(screen.getByTestId('backdrop')).not.toHaveAttribute('data-swiping')
      dispatchTouch(target, 'touchend', end)
      await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
      expect(onOpenChange).not.toHaveBeenCalled()
    },
  )

  it.each([
    {
      direction: 'down',
      axis: 'ignore-x',
      ambiguous: { x: 103, y: 101 },
      cross: { x: 140, y: 104 },
    },
  ] as const)(
    'hands cross-axis drags in $direction drawers to elements with the value',
    async ({ direction, axis, ambiguous, cross }) => {
      const onOpenChange = await open(direction)
      const target = screen.getByTestId(axis)
      const popup = screen.getByTestId('popup')
      const onTargetTouchMove = vi.fn()
      target.addEventListener('touchmove', onTargetTouchMove)
      expect(swipe(target, [ambiguous, cross])).toEqual([true, true])
      expect(onTargetTouchMove).toHaveBeenCalledTimes(2)
      expect(popup.style.getPropertyValue('--drawer-swipe-movement-x')).toBe('0px')
      expect(popup.style.getPropertyValue('--drawer-swipe-movement-y')).toBe('0px')
      dispatchTouch(target, 'touchend', cross)
      expect(onOpenChange).not.toHaveBeenCalled()
    },
  )

  it('keeps an ancestor that ignores all directions in effect over a nested axis value', async () => {
    const onOpenChange = await open('down')
    const target = screen.getByTestId('ignore-all')
    const end = { x: 100, y: 140 }
    expect(swipe(target, [end])).toEqual([true])
    dispatchTouch(target, 'touchend', end)
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('still swipes down drawers from elements with the cross-axis value', async () => {
    const onOpenChange = await open('down')
    const target = screen.getByTestId('ignore-x')
    const points = [
      { x: 101, y: 103 },
      { x: 102, y: 140 },
      { x: 102, y: 200 },
    ]
    expect(swipe(target, points)).toEqual([true, false, false])
    dispatchTouch(target, 'touchend', points[2])
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledTimes(1))
    expect(onOpenChange.mock.calls[0][0]).toBe(false)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('swipe')
  })
})
