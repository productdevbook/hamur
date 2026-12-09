import { Component, signal, viewChild } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Tooltip, TooltipRoot, createTooltipHandle } from '../src/tooltip'
import type { TooltipHandle, TooltipOpenChangeEvent } from '../src/tooltip'
import { fireEvent, flush, render, screen, waitFor } from './helpers'

async function hover(element: HTMLElement) {
  await fireEvent.pointerEnter(element, { pointerType: 'mouse' })
  await fireEvent.mouseEnter(element)
  await fireEvent.mouseMove(element)
}

const popup = `<ng-template hamurTooltipPortal [keepMounted]="keepMounted" [container]="container()">
  <div hamurTooltipPositioner data-testid="positioner" [side]="side" [sideOffset]="4" [className]="positionerClass" [styleFn]="positionerStyle">
    <div hamurTooltipPopup data-testid="popup" [className]="popupClass" [styleFn]="popupStyle">
      <div hamurTooltipArrow data-testid="arrow"></div>
      <div hamurTooltipViewport data-testid="viewport">Tip</div>
    </div>
  </div>
</ng-template>`

function create(
  options: {
    defaultOpen?: boolean
    disabled?: boolean
    closeOnClick?: boolean
    disableHoverablePopup?: boolean
    trackCursorAxis?: 'none' | 'x' | 'y' | 'both'
    keepMounted?: boolean
    triggerDisabled?: boolean
  } = {},
) {
  const onOpenChange = vi.fn()
  const onOpenChangeComplete = vi.fn()
  @Component({
    imports: [Tooltip],
    template: `<ng-container
      hamurTooltipRoot
      #root="hamurTooltipRoot"
      [open]="open()"
      [defaultOpen]="defaultOpen"
      [disabled]="disabled"
      [disableHoverablePopup]="disableHoverablePopup"
      [trackCursorAxis]="trackCursorAxis"
      [actionsRef]="actions"
      (openChange)="onOpenChange($event)"
      (openChangeComplete)="onOpenChangeComplete($event)"
    >
      <button
        hamurTooltipTrigger
        data-testid="trigger"
        [delay]="0"
        [closeDelay]="0"
        [closeOnClick]="closeOnClick"
        [disabled]="triggerDisabled"
        [className]="triggerClass"
        [styleFn]="triggerStyle"
      >
        Hover
      </button>
      ${popup}
    </ng-container>`,
  })
  class Host {
    readonly root = viewChild.required(TooltipRoot)
    open = signal<boolean | undefined>(undefined)
    container = signal<any>(undefined)
    actions: { current: any } = { current: null }
    defaultOpen = options.defaultOpen ?? false
    disabled = options.disabled ?? false
    closeOnClick = options.closeOnClick ?? true
    disableHoverablePopup = options.disableHoverablePopup ?? false
    trackCursorAxis = options.trackCursorAxis ?? 'none'
    keepMounted = options.keepMounted ?? false
    triggerDisabled = options.triggerDisabled ?? false
    side = 'bottom' as const
    positionerClass = (state: { side: string }) => `positioner-${state.side}`
    positionerStyle = (state: { open: boolean }) => ({ '--tip': state.open ? 'on' : 'off' })
    popupClass = 'popup-class second'
    popupStyle = () => ({ color: 'red' })
    triggerClass = (state: { open: boolean }) => (state.open ? 'trigger-open' : 'trigger-closed')
    triggerStyle = () => ({ color: 'blue' })
    onOpenChange = (event: TooltipOpenChangeEvent) => onOpenChange(event.open, event.details)
    onOpenChangeComplete = (open: boolean) => onOpenChangeComplete(open)
  }
  return { Host, onOpenChange, onOpenChangeComplete }
}

describe('Tooltip idioms', () => {
  it('opens uncontrolled, tells the reason and the event, and completes both ways', async () => {
    const { Host, onOpenChange, onOpenChangeComplete } = create()
    await render(Host)
    const trigger = screen.getByTestId('trigger')
    await hover(trigger)
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('data-open'))
    expect(onOpenChange).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ reason: 'trigger-hover', trigger }),
    )
    expect(onOpenChange.mock.calls[0]![1].event).toBeInstanceOf(Event)
    await waitFor(() => expect(onOpenChangeComplete).toHaveBeenLastCalledWith(true))
    await fireEvent.mouseLeave(trigger)
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    await waitFor(() => expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false))
  })

  it('follows a controlled open and holds it when the change is not applied', async () => {
    const { Host, onOpenChange } = create()
    const { component } = await render(Host)
    component.open.set(false)
    await flush()
    await hover(screen.getByTestId('trigger'))
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledTimes(1))
    expect(screen.queryByTestId('popup')).toBe(null)
    component.open.set(true)
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('data-open'))
    component.open.set(false)
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('opens from defaultOpen', async () => {
    const open = create({ defaultOpen: true })
    await render(open.Host)
    expect(screen.getByTestId('popup')).toHaveAttribute('data-open')
  })

  it('does not open on hover while the root is disabled', async () => {
    const { Host, onOpenChange } = create({ disabled: true })
    await render(Host)
    await hover(screen.getByTestId('trigger'))
    await flush()
    expect(screen.queryByTestId('popup')).toBe(null)
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('does not open on hover from a disabled trigger and marks it', async () => {
    const { Host } = create({ triggerDisabled: true })
    await render(Host)
    const trigger = screen.getByTestId('trigger')
    expect(trigger).toHaveAttribute('data-trigger-disabled')
    await hover(trigger)
    await flush()
    expect(screen.queryByTestId('popup')).toBe(null)
  })

  it('cancels a change from the callback', async () => {
    @Component({
      imports: [Tooltip],
      template: `<ng-container hamurTooltipRoot (openChange)="$event.details.cancel()">
        <button hamurTooltipTrigger data-testid="trigger" [delay]="0">T</button>
        <ng-template hamurTooltipPortal>
          <div hamurTooltipPositioner><div hamurTooltipPopup data-testid="popup">x</div></div>
        </ng-template>
      </ng-container>`,
    })
    class Host {}
    await render(Host)
    await hover(screen.getByTestId('trigger'))
    await flush()
    expect(screen.queryByTestId('popup')).toBe(null)
  })

  it('closes on a press of the trigger by default and not with closeOnClick off', async () => {
    const closing = create({ defaultOpen: true })
    const { user } = await render(closing.Host)
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(closing.onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'trigger-press' }),
    )
  })

  it('stays open on a press with closeOnClick off', async () => {
    const staying = create({ defaultOpen: true, closeOnClick: false })
    const { user } = await render(staying.Host)
    await user.click(screen.getByTestId('trigger'))
    await flush()
    expect(screen.getByTestId('popup')).toBeInTheDocument()
  })

  it('opens on focus and closes on Escape and on blur', async () => {
    const { Host, onOpenChange } = create()
    const { user } = await render(Host)
    await user.keyboard('[Tab]')
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('data-open'))
    expect(onOpenChange).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ reason: 'trigger-focus' }),
    )
    await user.keyboard('[Escape]')
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'escape-key' }),
    )
  })

  it('writes the positioner, popup and arrow attributes, and the class and style forms', async () => {
    const { Host } = create({ defaultOpen: true })
    await render(Host)
    const positioner = screen.getByTestId('positioner')
    const popupElement = screen.getByTestId('popup')
    expect(positioner).toHaveAttribute('role', 'presentation')
    expect(positioner).toHaveAttribute('data-open')
    expect(positioner).toHaveAttribute('data-side', 'bottom')
    expect(positioner).toHaveClass('positioner-bottom')
    expect(positioner.style.getPropertyValue('--tip')).toBe('on')
    expect(popupElement).toHaveClass('popup-class', 'second')
    expect(popupElement).toHaveAttribute('tabindex', '-1')
    expect(popupElement.style.color).toBe('red')
    expect(screen.getByTestId('arrow')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('trigger')).toHaveClass('trigger-open')
    expect(screen.getByTestId('trigger').style.color).toBe('blue')
    expect(screen.getByTestId('trigger')).toHaveAttribute('data-popup-open')
    expect(screen.getByTestId('viewport').querySelector('[data-current]')).not.toBe(null)
  })

  it('marks the cursor tracking on the positioner and removes hover on the popup when asked', async () => {
    const tracking = create({ defaultOpen: true, trackCursorAxis: 'x' })
    await render(tracking.Host)
    expect(screen.getByTestId('positioner')).toHaveAttribute('data-instant', 'tracking-cursor')
  })

  it('disables pointer events on the positioner with disableHoverablePopup', async () => {
    const { Host } = create({ defaultOpen: true, disableHoverablePopup: true })
    await render(Host)
    expect(screen.getByTestId('positioner').style.pointerEvents).toBe('none')
  })

  it('keeps a keepMounted portal hidden while closed and into a container', async () => {
    const { Host } = create({ keepMounted: true })
    const { component } = await render(Host)
    expect(screen.getByTestId('positioner')).toHaveAttribute('hidden')
    const container = document.createElement('section')
    document.body.appendChild(container)
    component.container.set(container)
    await waitFor(() => expect(container.contains(screen.getByTestId('popup'))).toBe(true))
    container.remove()
  })

  it('gives the actions to actionsRef and closes through them', async () => {
    const { Host } = create({ defaultOpen: true })
    const { component } = await render(Host)
    await waitFor(() => expect(component.actions.current).not.toBe(null))
    component.actions.current.close()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('exposes the payload and the store on the root reference', async () => {
    const { Host } = create()
    const { component } = await render(Host)
    expect(component.root().payload()).toBe(undefined)
    expect(component.root().store).toBeTruthy()
  })
})

describe('Tooltip handles and detached triggers', () => {
  function detached() {
    @Component({
      imports: [Tooltip],
      template: ` <button
          hamurTooltipTrigger
          id="one"
          data-testid="one"
          [handle]="handle"
          [payload]="'A'"
          [delay]="0"
        >
          One
        </button>
        <button
          hamurTooltipTrigger
          id="two"
          data-testid="two"
          [handle]="handle"
          [payload]="'B'"
          [delay]="0"
        >
          Two
        </button>
        <ng-container
          hamurTooltipRoot
          [handle]="handle"
          #root="hamurTooltipRoot"
          [triggerId]="triggerId()"
          (openChange)="changes.push($event.open)"
        >
          <ng-template hamurTooltipPortal>
            <div hamurTooltipPositioner>
              <div hamurTooltipPopup data-testid="popup">{{ root.payload() }}</div>
            </div>
          </ng-template>
        </ng-container>`,
    })
    class Host {
      handle: TooltipHandle<string> = createTooltipHandle<string>()
      triggerId = signal<string | null | undefined>(undefined)
      changes: boolean[] = []
    }
    return Host
  }

  it('opens by the handle with the payload of the trigger, and reports isOpen', async () => {
    const { component } = await render(detached())
    expect(component.handle.isOpen).toBe(false)
    component.handle.open('two')
    await waitFor(() => expect(screen.getByTestId('popup').textContent).toBe('B'))
    expect(component.handle.isOpen).toBe(true)
    expect(screen.getByTestId('two')).toHaveAttribute('data-popup-open')
    component.handle.close()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(component.handle.isOpen).toBe(false)
  })

  it('opens the detached trigger on hover with its payload and switches triggers', async () => {
    await render(detached())
    await hover(screen.getByTestId('one'))
    await waitFor(() => expect(screen.getByTestId('popup').textContent).toBe('A'))
    await fireEvent.mouseLeave(screen.getByTestId('one'))
    await hover(screen.getByTestId('two'))
    await waitFor(() => expect(screen.getByTestId('popup').textContent).toBe('B'))
  })

  it('follows a controlled triggerId', async () => {
    const { component } = await render(detached())
    component.triggerId.set('one')
    await flush()
    component.handle.open('one')
    await waitFor(() => expect(screen.getByTestId('popup').textContent).toBe('A'))
  })

  it('throws for a trigger without a root or a handle', async () => {
    @Component({
      imports: [Tooltip],
      template: `<button hamurTooltipTrigger>T</button>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/Tooltip.Trigger> must be either used within/)
  })
})

describe('Tooltip.Provider', () => {
  it('opens a second tooltip with no delay after the first closed within the timeout', async () => {
    @Component({
      imports: [Tooltip],
      template: `<ng-container hamurTooltipProvider [delay]="600" [closeDelay]="0" [timeout]="400">
        @for (id of ['a', 'b']; track id) {
          <ng-container hamurTooltipRoot>
            <button hamurTooltipTrigger [attr.data-testid]="'trigger-' + id">{{ id }}</button>
            <ng-template hamurTooltipPortal>
              <div hamurTooltipPositioner>
                <div hamurTooltipPopup [attr.data-testid]="'popup-' + id">{{ id }}</div>
              </div>
            </ng-template>
          </ng-container>
        }
      </ng-container>`,
    })
    class Host {}
    await render(Host)
    expect(screen.queryByTestId('popup-a')).toBe(null)
    await hover(screen.getByTestId('trigger-a'))
    expect(screen.queryByTestId('popup-a')).toBe(null)
    await waitFor(() => expect(screen.getByTestId('popup-a')).toBeInTheDocument(), {
      timeout: 2000,
    })
    await fireEvent.mouseLeave(screen.getByTestId('trigger-a'))
    await waitFor(() => expect(screen.queryByTestId('popup-a')).toBe(null))
    await hover(screen.getByTestId('trigger-b'))
    await waitFor(() => expect(screen.getByTestId('popup-b')).toBeInTheDocument(), {
      timeout: 300,
    })
  })
})

describe('Tooltip asleep', () => {
  function tooltips(count: number) {
    @Component({
      imports: [Tooltip],
      template: `
        @for (index of indexes; track index) {
          <ng-container hamurTooltipRoot>
            <button hamurTooltipTrigger [delay]="0" [attr.data-testid]="'trigger-' + index">
              Open
            </button>
            <ng-template hamurTooltipPortal>
              <div hamurTooltipPositioner>
                <div hamurTooltipPopup [attr.data-testid]="'popup-' + index">Content</div>
              </div>
            </ng-template>
          </ng-container>
        }
      `,
    })
    class Host {
      indexes = Array.from({ length: count }, (_, index) => index)
    }
    return Host
  }

  async function documentListeners(count: number) {
    const added = vi.spyOn(document, 'addEventListener')
    const rendered = await render(tooltips(count))
    const calls = added.mock.calls.length
    added.mockRestore()
    return { calls, ...rendered }
  }

  it('adds no document listener for 100 closed tooltips, and the first hover opens one', async () => {
    const empty = await documentListeners(0)
    const many = await documentListeners(100)
    expect(many.calls).toBe(empty.calls)
    expect(document.querySelector('[data-base-ui-portal]')).toBe(null)

    await hover(screen.getByTestId('trigger-7'))
    await waitFor(() => expect(screen.getByTestId('popup-7')).toBeInTheDocument())
    expect(document.querySelectorAll('[data-base-ui-portal]')).toHaveLength(1)
  })
})
