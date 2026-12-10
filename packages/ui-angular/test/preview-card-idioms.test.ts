import { Component, signal, viewChild } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { PreviewCard, PreviewCardRoot, createPreviewCardHandle } from '../src/preview-card'
import type { PreviewCardHandle, PreviewCardOpenChangeEvent } from '../src/preview-card'
import { fireEvent, flush, render, screen, waitFor } from './helpers'

async function hover(element: HTMLElement) {
  await fireEvent.pointerEnter(element, { pointerType: 'mouse' })
  await fireEvent.mouseEnter(element)
  await fireEvent.mouseMove(element)
}

function create(options: { defaultOpen?: boolean; keepMounted?: boolean } = {}) {
  const onOpenChange = vi.fn()
  const onOpenChangeComplete = vi.fn()
  @Component({
    imports: [PreviewCard],
    template: `<ng-container
      hamurPreviewCardRoot
      #root="hamurPreviewCardRoot"
      [open]="open()"
      [defaultOpen]="defaultOpen"
      [actionsRef]="actions"
      (openChange)="onOpenChange($event)"
      (openChangeComplete)="onOpenChangeComplete($event)"
    >
      <a
        href="#"
        hamurPreviewCardTrigger
        data-testid="trigger"
        [delay]="0"
        [closeDelay]="0"
        [className]="triggerClass"
        [styleFn]="triggerStyle"
        >Link</a
      >
      <ng-template hamurPreviewCardPortal [keepMounted]="keepMounted" [container]="container()">
        <div hamurPreviewCardBackdrop data-testid="backdrop" [className]="'backdrop-class'"></div>
        <div
          hamurPreviewCardPositioner
          data-testid="positioner"
          [side]="'top'"
          [sideOffset]="6"
          [className]="positionerClass"
          [styleFn]="positionerStyle"
        >
          <div
            hamurPreviewCardPopup
            data-testid="popup"
            [className]="popupClass"
            [styleFn]="popupStyle"
          >
            <div hamurPreviewCardArrow data-testid="arrow"></div>
            <div hamurPreviewCardViewport data-testid="viewport">Card</div>
          </div>
        </div>
      </ng-template>
    </ng-container>`,
  })
  class Host {
    readonly root = viewChild.required(PreviewCardRoot)
    open = signal<boolean | undefined>(undefined)
    container = signal<any>(undefined)
    actions: { current: any } = { current: null }
    defaultOpen = options.defaultOpen ?? false
    keepMounted = options.keepMounted ?? false
    positionerClass = (state: { side: string }) => `positioner-${state.side}`
    positionerStyle = (state: { open: boolean }) => ({ '--card': state.open ? 'on' : 'off' })
    popupClass = 'popup-class second'
    popupStyle = () => ({ color: 'red' })
    triggerClass = (state: { open: boolean }) => (state.open ? 'trigger-open' : 'trigger-closed')
    triggerStyle = () => ({ color: 'blue' })
    onOpenChange = (event: PreviewCardOpenChangeEvent) => onOpenChange(event.open, event.details)
    onOpenChangeComplete = (open: boolean) => onOpenChangeComplete(open)
  }
  return { Host, onOpenChange, onOpenChangeComplete }
}

describe('PreviewCard idioms', () => {
  it('opens uncontrolled, tells the reason, the event and the trigger, and completes both ways', async () => {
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
    const { Host } = create({ defaultOpen: true })
    await render(Host)
    expect(screen.getByTestId('popup')).toHaveAttribute('data-open')
  })

  it('cancels a change from the callback', async () => {
    @Component({
      imports: [PreviewCard],
      template: `<ng-container hamurPreviewCardRoot (openChange)="$event.details.cancel()">
        <a href="#" hamurPreviewCardTrigger data-testid="trigger" [delay]="0">T</a>
        <ng-template hamurPreviewCardPortal>
          <div hamurPreviewCardPositioner>
            <div hamurPreviewCardPopup data-testid="popup">x</div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {}
    await render(Host)
    await hover(screen.getByTestId('trigger'))
    await flush()
    expect(screen.queryByTestId('popup')).toBe(null)
  })

  it('writes the part attributes, and the class and style forms', async () => {
    const { Host } = create({ defaultOpen: true })
    await render(Host)
    const positioner = screen.getByTestId('positioner')
    const popup = screen.getByTestId('popup')
    expect(positioner).toHaveAttribute('role', 'presentation')
    expect(positioner).toHaveAttribute('data-side', 'top')
    expect(positioner).toHaveClass('positioner-top')
    expect(positioner.style.getPropertyValue('--card')).toBe('on')
    expect(popup).toHaveClass('popup-class', 'second')
    expect(popup.style.color).toBe('red')
    expect(screen.getByTestId('arrow')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByTestId('backdrop')).toHaveClass('backdrop-class')
    expect(screen.getByTestId('backdrop')).toHaveAttribute('role', 'presentation')
    expect(screen.getByTestId('trigger')).toHaveClass('trigger-open')
    expect(screen.getByTestId('trigger').style.color).toBe('blue')
    expect(screen.getByTestId('trigger')).toHaveAttribute('data-popup-open')
    expect(screen.getByTestId('viewport').querySelector('[data-current]')).not.toBe(null)
  })

  it('keeps a keepMounted portal hidden while closed and moves it into a container', async () => {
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

  it('does not reopen from a touch pointer', async () => {
    const { Host } = create()
    await render(Host)
    const trigger = screen.getByTestId('trigger')
    await fireEvent.pointerEnter(trigger, { pointerType: 'touch' })
    await fireEvent.mouseEnter(trigger)
    await flush()
    expect(screen.queryByTestId('popup')).toBe(null)
  })
})

describe('PreviewCard handles and detached triggers', () => {
  function detached() {
    @Component({
      imports: [PreviewCard],
      template: ` <a
          href="#"
          hamurPreviewCardTrigger
          id="one"
          data-testid="one"
          [handle]="handle"
          [payload]="'A'"
          [delay]="0"
          >One</a
        >
        <a
          href="#"
          hamurPreviewCardTrigger
          id="two"
          data-testid="two"
          [handle]="handle"
          [payload]="'B'"
          [delay]="0"
          >Two</a
        >
        <ng-container
          hamurPreviewCardRoot
          [handle]="handle"
          #root="hamurPreviewCardRoot"
          [triggerId]="triggerId()"
        >
          <ng-template hamurPreviewCardPortal>
            <div hamurPreviewCardPositioner>
              <div hamurPreviewCardPopup data-testid="popup">{{ root.payload() }}</div>
            </div>
          </ng-template>
        </ng-container>`,
    })
    class Host {
      handle: PreviewCardHandle<string> = createPreviewCardHandle<string>()
      triggerId = signal<string | null | undefined>(undefined)
    }
    return Host
  }

  it('opens by the handle with the payload of the trigger', async () => {
    const { component } = await render(detached())
    component.handle.open('two')
    await waitFor(() => expect(screen.getByTestId('popup').textContent).toBe('B'))
    expect(screen.getByTestId('two')).toHaveAttribute('data-popup-open')
    component.handle.close()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('switches between detached triggers on hover', async () => {
    await render(detached())
    await hover(screen.getByTestId('one'))
    await waitFor(() => expect(screen.getByTestId('popup').textContent).toBe('A'))
    await fireEvent.mouseLeave(screen.getByTestId('one'))
    await hover(screen.getByTestId('two'))
    await waitFor(() => expect(screen.getByTestId('popup').textContent).toBe('B'))
  })

  it('throws for a trigger without a root or a handle', async () => {
    @Component({
      imports: [PreviewCard],
      template: `<a href="#" hamurPreviewCardTrigger>T</a>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/PreviewCard.Trigger> must be either used within/)
  })
})

describe('PreviewCard asleep', () => {
  function cards(count: number) {
    @Component({
      imports: [PreviewCard],
      template: `
        @for (index of indexes; track index) {
          <ng-container hamurPreviewCardRoot>
            <a href="#" hamurPreviewCardTrigger [delay]="0" [attr.data-testid]="'trigger-' + index"
              >Open</a
            >
            <ng-template hamurPreviewCardPortal>
              <div hamurPreviewCardPositioner>
                <div hamurPreviewCardPopup [attr.data-testid]="'popup-' + index">Content</div>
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
    const rendered = await render(cards(count))
    const calls = added.mock.calls.length
    added.mockRestore()
    return { calls, ...rendered }
  }

  it('adds no document listener for 100 closed preview cards, and the first hover opens one', async () => {
    const empty = await documentListeners(0)
    const many = await documentListeners(100)
    expect(many.calls).toBe(empty.calls)
    expect(document.querySelector('[data-base-ui-portal]')).toBe(null)

    await hover(screen.getByTestId('trigger-7'))
    await waitFor(() => expect(screen.getByTestId('popup-7')).toBeInTheDocument())
    expect(document.querySelectorAll('[data-base-ui-portal]')).toHaveLength(1)
  })
})
