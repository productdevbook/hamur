import { Component, signal, viewChild } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Dialog } from '../src/dialog'
import { Drawer, DrawerRoot, createDrawerHandle } from '../src/drawer'
import type { DrawerHandle, DrawerOpenChangeEvent, DrawerSnapPointChangeEvent } from '../src/drawer'
import { FloatingPanel } from '../src/floating-panel'
import { flush, render, screen, waitFor, withState } from './helpers'

function create(
  options: {
    defaultOpen?: boolean
    modal?: boolean | 'trap-focus'
    disablePointerDismissal?: boolean
    keepMounted?: boolean
    swipeDirection?: 'down' | 'up' | 'left' | 'right'
    snapPoints?: (number | string)[]
    defaultSnapPoint?: number | string
    snapPoint?: number | string
  } = {},
) {
  const onOpenChange = vi.fn()
  const onOpenChangeComplete = vi.fn()
  const onSnapPointChange = vi.fn()
  @Component({
    imports: [Drawer],
    template: `<ng-container
        hamurDrawerRoot
        #root="hamurDrawerRoot"
        [open]="open()"
        [defaultOpen]="defaultOpen"
        [modal]="modal"
        [disablePointerDismissal]="disablePointerDismissal"
        [swipeDirection]="swipeDirection"
        [snapPoints]="snapPoints"
        [defaultSnapPoint]="defaultSnapPoint"
        [snapPoint]="snapPoint()"
        [actionsRef]="actions"
        (openChange)="onOpenChange($event)"
        (openChangeComplete)="onOpenChangeComplete($event)"
        (snapPointChange)="onSnapPointChange($event)"
      >
        <button
          hamurDrawerTrigger
          data-testid="trigger"
          [className]="triggerClass"
          [styleFn]="triggerStyle"
        >
          Open
        </button>
        <div data-testid="outside">Outside</div>
        <ng-template hamurDrawerPortal [keepMounted]="keepMounted">
          <div hamurDrawerBackdrop data-testid="backdrop" [className]="'backdrop-class'"></div>
          <div hamurDrawerViewport data-testid="viewport" [className]="viewportClass">
            <div
              hamurDrawerPopup
              data-testid="popup"
              [className]="popupClass"
              [styleFn]="popupStyle"
              [initialFocus]="initialFocus()"
              [finalFocus]="finalFocus()"
            >
              <h2 hamurDrawerTitle id="author-title" data-testid="title">Title</h2>
              <p hamurDrawerDescription data-testid="description">Description</p>
              <div hamurDrawerContent data-testid="content">
                <input data-testid="input" />
              </div>
              <button hamurDrawerClose data-testid="close" [disabled]="closeDisabled()">
                Close
              </button>
            </div>
          </div>
        </ng-template>
      </ng-container>
      <button data-testid="final">Final</button>`,
  })
  class Host {
    readonly root = viewChild.required(DrawerRoot)
    open = signal<boolean | undefined>(undefined)
    snapPoint = signal<number | string | undefined>(options.snapPoint)
    closeDisabled = signal(false)
    initialFocus = signal<any>(undefined)
    finalFocus = signal<any>(undefined)
    actions: { current: any } = { current: null }
    defaultOpen = options.defaultOpen ?? false
    modal = options.modal ?? true
    disablePointerDismissal = options.disablePointerDismissal ?? false
    keepMounted = options.keepMounted ?? false
    swipeDirection = options.swipeDirection ?? 'down'
    snapPoints = options.snapPoints
    defaultSnapPoint = options.defaultSnapPoint
    popupClass = withState((state: { open: boolean }) =>
      state.open ? 'popup-open' : 'popup-closed',
    )
    viewportClass = withState((state: { nestedDialogOpen: boolean }) =>
      state.nestedDialogOpen ? 'nested-dialog' : 'no-nested',
    )
    popupStyle = () => ({ '--drawer': 'yes' })
    triggerClass = 'trigger-class second'
    triggerStyle = () => ({ color: 'blue' })
    onOpenChange = (event: DrawerOpenChangeEvent) => onOpenChange(event.open, event.details)
    onOpenChangeComplete = (open: boolean) => onOpenChangeComplete(open)
    onSnapPointChange = (
      event: Omit<DrawerSnapPointChangeEvent, 'details'> & { details: unknown },
    ) => onSnapPointChange(event.snapPoint, event.details)
  }
  return { Host, onOpenChange, onOpenChangeComplete, onSnapPointChange }
}

describe('Drawer idioms', () => {
  it('opens uncontrolled, tells the reason, the event and the trigger, and completes both ways', async () => {
    const { Host, onOpenChange, onOpenChangeComplete } = create()
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    expect(screen.queryByTestId('popup')).toBe(null)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await user.click(trigger)
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('data-open'))
    expect(onOpenChange).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ reason: 'trigger-press', trigger }),
    )
    expect(onOpenChange.mock.calls[0]![1].event.type).toBe('click')
    await waitFor(() => expect(onOpenChangeComplete).toHaveBeenLastCalledWith(true))
    await user.click(screen.getByTestId('close'))
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'close-press' }),
    )
    await waitFor(() => expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false))
  })

  it('holds a controlled open until it changes and reports the request', async () => {
    const { Host, onOpenChange } = create()
    const { component, user } = await render(Host)
    component.open.set(false)
    await flush()
    await user.click(screen.getByTestId('trigger'))
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('popup')).toBe(null)
    component.open.set(true)
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('data-open'))
    await user.keyboard('[Escape]')
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'escape-key' }),
    )
    expect(screen.getByTestId('popup')).toBeInTheDocument()
    component.open.set(false)
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('cancels a change from the callback', async () => {
    @Component({
      imports: [Drawer],
      template: `<ng-container hamurDrawerRoot (openChange)="$event.details.cancel()">
        <button hamurDrawerTrigger data-testid="trigger">T</button>
        <ng-template hamurDrawerPortal
          ><div hamurDrawerPopup data-testid="popup">x</div></ng-template
        >
      </ng-container>`,
    })
    class Host {}
    const { user } = await render(Host)
    await user.click(screen.getByTestId('trigger'))
    await flush()
    expect(screen.queryByTestId('popup')).toBe(null)
    expect(screen.getByTestId('trigger')).toHaveAttribute('aria-expanded', 'false')
  })

  it('writes the roles, the references and the trigger attributes', async () => {
    const { Host } = create({ defaultOpen: true })
    await render(Host)
    const popup = screen.getByTestId('popup')
    const trigger = screen.getByTestId('trigger')
    expect(popup).toHaveAttribute('role', 'dialog')
    expect(popup).toHaveAttribute('tabindex', '-1')
    expect(popup).toHaveAttribute('aria-labelledby', 'author-title')
    expect(popup).toHaveAttribute('aria-describedby', screen.getByTestId('description').id)
    expect(screen.getByTestId('description').id).not.toBe('')
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(trigger).toHaveAttribute('aria-controls', popup.id)
    expect(trigger).toHaveAttribute('data-popup-open')
    expect(screen.getByTestId('backdrop')).toHaveAttribute('role', 'presentation')
    expect(screen.getByTestId('viewport')).toHaveAttribute('role', 'presentation')
    expect(screen.getByTestId('content')).toHaveAttribute('data-drawer-content')
  })

  it('applies the class and style forms', async () => {
    const { Host } = create({ defaultOpen: true })
    await render(Host)
    expect(screen.getByTestId('popup')).toHaveClass('popup-open')
    expect(screen.getByTestId('popup').style.getPropertyValue('--drawer')).toBe('yes')
    expect(screen.getByTestId('trigger')).toHaveClass('trigger-class', 'second')
    expect(screen.getByTestId('trigger').style.color).toBe('blue')
    expect(screen.getByTestId('backdrop')).toHaveClass('backdrop-class')
  })

  it('closes on an outside press unless disablePointerDismissal', async () => {
    const dismissing = create({ defaultOpen: true, modal: false })
    const { user } = await render(dismissing.Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    await user.click(screen.getByTestId('popup'))
    await flush()
    expect(dismissing.onOpenChange).not.toHaveBeenCalled()
    await user.click(document.body)
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(dismissing.onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'outside-press' }),
    )
  })

  it('ignores an outside press with disablePointerDismissal', async () => {
    const { Host, onOpenChange } = create({
      defaultOpen: true,
      modal: false,
      disablePointerDismissal: true,
    })
    const { user } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    await user.click(document.body)
    await flush()
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('popup')).toBeInTheDocument()
  })

  it('moves focus into the popup and back to the trigger', async () => {
    const { Host } = create()
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    await user.click(trigger)
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveFocus())
    await user.keyboard('[Escape]')
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('takes initialFocus and finalFocus as an element, a function and a ref object', async () => {
    const { Host } = create()
    const { user, component } = await render(Host)
    component.initialFocus.set(() => screen.getByTestId('close'))
    component.finalFocus.set({ current: screen.getByTestId('final') })
    await flush()
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('close')).toHaveFocus())
    await user.keyboard('[Escape]')
    await waitFor(() => expect(screen.getByTestId('final')).toHaveFocus())
  })

  it('keeps a keepMounted portal hidden while closed', async () => {
    const { Host } = create({ keepMounted: true })
    const { user } = await render(Host)
    expect(screen.getByTestId('popup')).toHaveAttribute('hidden')
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('popup')).not.toHaveAttribute('hidden'))
  })

  it('does not close from a disabled close button', async () => {
    const { Host } = create({ defaultOpen: true })
    const { component, user } = await render(Host)
    component.closeDisabled.set(true)
    await flush()
    expect(screen.getByTestId('close')).toHaveAttribute('data-disabled')
    await user.click(screen.getByTestId('close'))
    await flush()
    expect(screen.getByTestId('popup')).toBeInTheDocument()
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

  it('portals under the body and unmounts the portal on close', async () => {
    const { Host } = create({ defaultOpen: true })
    const { user } = await render(Host)
    const popup = await screen.findByTestId('popup')
    expect(popup.closest('[data-base-ui-portal]')?.parentElement).toBe(document.body)
    await user.click(screen.getByTestId('close'))
    await waitFor(() => expect(document.querySelector('[data-base-ui-portal]')).toBe(null))
  })
})

describe('Drawer idioms: drawer parts', () => {
  it('writes the swipe direction and the snap point state', async () => {
    const { Host } = create({ defaultOpen: true, swipeDirection: 'right' })
    await render(Host)
    const popup = await screen.findByTestId('popup')
    expect(popup).toHaveAttribute('data-swipe-direction', 'right')
    expect(popup).not.toHaveAttribute('data-expanded')
    expect(popup.style.getPropertyValue('--drawer-snap-point-offset')).toBe('0px')
    expect(popup.style.getPropertyValue('--drawer-swipe-strength')).toBe('1')
  })

  it('marks the drawer expanded at the full snap point and follows a controlled snapPoint', async () => {
    const { Host } = create({ defaultOpen: true, snapPoints: [0.5, 1], snapPoint: 0.5 })
    const { component } = await render(Host)
    const popup = await screen.findByTestId('popup')
    expect(popup).not.toHaveAttribute('data-expanded')
    component.snapPoint.set(1)
    await waitFor(() => expect(popup).toHaveAttribute('data-expanded'))
  })

  it('starts at defaultSnapPoint and reports a close to the first snap point', async () => {
    const { Host, onSnapPointChange } = create({
      defaultOpen: true,
      snapPoints: [0.5, 1],
      defaultSnapPoint: 1,
    })
    const { user } = await render(Host)
    const popup = await screen.findByTestId('popup')
    expect(popup).toHaveAttribute('data-expanded')
    await user.click(screen.getByTestId('close'))
    await waitFor(() => expect(onSnapPointChange).toHaveBeenCalled())
    expect(onSnapPointChange.mock.calls[0]![0]).toBe(1)
    expect(onSnapPointChange.mock.calls[0]![1].reason).toBe('close-press')
  })

  it('reports a snap point change with the payload name snapPoint', async () => {
    const { Host, onSnapPointChange } = create({
      defaultOpen: true,
      snapPoints: ['148px', '355px'],
    })
    const { user } = await render(Host)
    await screen.findByTestId('popup')
    await user.click(screen.getByTestId('close'))
    await waitFor(() => expect(onSnapPointChange).toHaveBeenCalled())
    expect(onSnapPointChange).toHaveBeenLastCalledWith(
      '148px',
      expect.objectContaining({ reason: 'close-press' }),
    )
  })

  it('traps focus without locking the scroll for modal "trap-focus"', async () => {
    const { Host } = create({ defaultOpen: true, modal: 'trap-focus' })
    await render(Host)
    await screen.findByTestId('popup')
    expect(
      document.querySelector('[data-base-ui-portal] > [role="presentation"][style*="inset"]'),
    ).toBe(null)
  })

  it('renders the backdrop with forceRender when nested', async () => {
    @Component({
      imports: [Drawer],
      template: `<ng-container hamurDrawerRoot [defaultOpen]="true">
        <ng-template hamurDrawerPortal>
          <div hamurDrawerPopup data-testid="outer">
            <ng-container hamurDrawerRoot [defaultOpen]="true">
              <ng-template hamurDrawerPortal>
                <div hamurDrawerBackdrop data-testid="plain"></div>
                <div hamurDrawerBackdrop data-testid="forced" [forceRender]="true"></div>
                <div hamurDrawerPopup data-testid="inner"></div>
              </ng-template>
            </ng-container>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {}
    await render(Host)
    await waitFor(() => expect(screen.getByTestId('inner')).toBeInTheDocument())
    expect(screen.getByTestId('inner')).toHaveAttribute('data-nested')
    expect(screen.queryByTestId('plain')).toBe(null)
    expect(screen.getByTestId('forced')).toBeInTheDocument()
    expect(screen.getByTestId('outer')).toHaveAttribute('data-nested-drawer-open')
  })

  it('stacks a nested drawer and marks the parent', async () => {
    @Component({
      imports: [Drawer],
      template: `<ng-container hamurDrawerRoot [defaultOpen]="true">
        <ng-template hamurDrawerPortal>
          <div hamurDrawerPopup data-testid="outer">
            <ng-container hamurDrawerRoot [defaultOpen]="true">
              <ng-template hamurDrawerPortal>
                <div hamurDrawerPopup data-testid="inner"></div>
              </ng-template>
            </ng-container>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {}
    await render(Host)
    await waitFor(() => expect(screen.getByTestId('inner')).toBeInTheDocument())
    expect(screen.getByTestId('inner')).toHaveAttribute('data-nested')
    expect(screen.getByTestId('outer')).toHaveAttribute('data-nested-drawer-open')
  })

  it('reports the open drawer to the provider, its indent and its background', async () => {
    @Component({
      imports: [Drawer],
      template: `<ng-container hamurDrawerProvider>
        <div hamurDrawerIndentBackground data-testid="indent-background"></div>
        <div hamurDrawerIndent data-testid="indent">Page</div>
        <ng-container hamurDrawerRoot>
          <button hamurDrawerTrigger data-testid="trigger">Open</button>
          <ng-template hamurDrawerPortal>
            <div hamurDrawerPopup data-testid="popup">
              <button hamurDrawerClose data-testid="close">Close</button>
            </div>
          </ng-template>
        </ng-container>
      </ng-container>`,
    })
    class Host {}
    const { user } = await render(Host)
    const indent = screen.getByTestId('indent')
    const background = screen.getByTestId('indent-background')
    expect(indent).toHaveAttribute('data-inactive')
    expect(background).toHaveAttribute('data-inactive')
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(indent).toHaveAttribute('data-active'))
    expect(background).toHaveAttribute('data-active')
    expect(indent.style.getPropertyValue('--drawer-swipe-progress')).toBe('0')
    await user.click(screen.getByTestId('close'))
    await waitFor(() => expect(indent).toHaveAttribute('data-inactive'))
  })

  it('renders an indent outside a provider as inactive', async () => {
    @Component({
      imports: [Drawer],
      template: `<div hamurDrawerIndent data-testid="indent">Page</div>
        <div hamurDrawerIndentBackground data-testid="indent-background"></div>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('indent')).toHaveAttribute('data-inactive')
    expect(screen.getByTestId('indent-background')).toHaveAttribute('data-inactive')
  })

  it('renders a swipe area with its own id, direction and disabled state', async () => {
    @Component({
      imports: [Drawer],
      template: `<ng-container hamurDrawerRoot>
        <div
          hamurDrawerSwipeArea
          id="area"
          data-testid="swipe-area"
          swipeDirection="left"
          [disabled]="disabled()"
        ></div>
      </ng-container>`,
    })
    class Host {
      disabled = signal(false)
    }
    const { component } = await render(Host)
    const area = screen.getByTestId('swipe-area')
    expect(area.id).toBe('area')
    expect(area).toHaveAttribute('role', 'presentation')
    expect(area).toHaveAttribute('aria-hidden', 'true')
    expect(area).toHaveAttribute('data-swipe-direction', 'left')
    expect(area).toHaveAttribute('data-closed')
    expect(area).not.toHaveAttribute('data-disabled')
    component.disabled.set(true)
    await waitFor(() => expect(area).toHaveAttribute('data-disabled'))
    expect(area.style.pointerEvents).toBe('none')
  })

  it('generates a swipe area id and defaults its direction to the opposite of the drawer', async () => {
    @Component({
      imports: [Drawer],
      template: `<ng-container hamurDrawerRoot>
        <div hamurDrawerSwipeArea data-testid="swipe-area"></div>
      </ng-container>`,
    })
    class Host {}
    await render(Host)
    const area = screen.getByTestId('swipe-area')
    expect(area.id).not.toBe('')
    expect(area).toHaveAttribute('data-swipe-direction', 'up')
  })

  it('renders inside a virtual keyboard provider', async () => {
    @Component({
      imports: [Drawer],
      template: `<ng-container hamurDrawerRoot [defaultOpen]="true">
        <ng-container hamurDrawerVirtualKeyboardProvider>
          <ng-template hamurDrawerPortal>
            <div hamurDrawerViewport><div hamurDrawerPopup data-testid="popup"></div></div>
          </ng-template>
        </ng-container>
      </ng-container>`,
    })
    class Host {}
    await render(Host)
    expect(await screen.findByTestId('popup')).toBeInTheDocument()
  })

  it('names the root when a part is outside it', async () => {
    @Component({
      imports: [Drawer],
      template: `<div hamurDrawerContent></div>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/RootContext is missing/)
  })
})

describe('Drawer handles and detached triggers', () => {
  function detached() {
    @Component({
      imports: [Drawer],
      template: ` <button
          hamurDrawerTrigger
          id="one"
          data-testid="one"
          [handle]="handle"
          [payload]="'A'"
        >
          One
        </button>
        <button hamurDrawerTrigger id="two" data-testid="two" [handle]="handle" [payload]="'B'">
          Two
        </button>
        <ng-container
          hamurDrawerRoot
          [handle]="handle"
          #root="hamurDrawerRoot"
          [triggerId]="triggerId()"
        >
          <ng-template hamurDrawerPortal>
            <div hamurDrawerPopup data-testid="popup">{{ root.payload() }}</div>
          </ng-template>
        </ng-container>`,
    })
    class Host {
      handle: DrawerHandle<string> = createDrawerHandle<string>()
      triggerId = signal<string | null | undefined>(undefined)
    }
    return Host
  }

  it('opens from a detached trigger with its payload', async () => {
    const { user } = await render(detached())
    await user.click(screen.getByTestId('two'))
    await waitFor(() => expect(screen.getByTestId('popup').textContent).toBe('B'))
    expect(screen.getByTestId('two')).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByTestId('one')).toHaveAttribute('aria-expanded', 'false')
  })

  it('opens by the handle and reports isOpen', async () => {
    const { component } = await render(detached())
    expect(component.handle.isOpen).toBe(false)
    component.handle.open('one')
    await waitFor(() => expect(screen.getByTestId('popup').textContent).toBe('A'))
    expect(component.handle.isOpen).toBe(true)
    component.handle.close()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(component.handle.isOpen).toBe(false)
  })

  it('marks the controlled trigger id as the active trigger', async () => {
    const { component } = await render(detached())
    component.triggerId.set('two')
    component.handle.open('two')
    await waitFor(() => expect(screen.getByTestId('popup').textContent).toBe('B'))
    expect(screen.getByTestId('two')).toHaveAttribute('data-popup-open')
  })

  it('throws for a trigger without a root or a handle', async () => {
    @Component({
      imports: [Drawer],
      template: `<button hamurDrawerTrigger>T</button>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(
      /(Drawer|Dialog).Trigger> must be (either )?used within/,
    )
  })
})

describe('Drawer nesting with Dialog', () => {
  function nested(outer: 'drawer' | 'dialog') {
    const template =
      outer === 'drawer'
        ? `<ng-container hamurDrawerRoot [defaultOpen]="true">
            <ng-template hamurDrawerPortal>
              <div hamurDrawerViewport data-testid="outer-viewport" [className]="viewportClass">
                <div hamurDrawerPopup data-testid="outer">
                  <ng-container hamurDialogRoot>
                    <button hamurDialogTrigger data-testid="inner-trigger">Open inner</button>
                    <ng-template hamurDialogPortal>
                      <div hamurDialogPopup data-testid="inner">
                        <button hamurDialogClose data-testid="inner-close">Close inner</button>
                      </div>
                    </ng-template>
                  </ng-container>
                </div>
              </div>
            </ng-template>
          </ng-container>`
        : `<ng-container hamurDialogRoot [defaultOpen]="true">
            <ng-template hamurDialogPortal>
              <div hamurDialogPopup data-testid="outer">
                <ng-container hamurDrawerRoot>
                  <button hamurDrawerTrigger data-testid="inner-trigger">Open inner</button>
                  <ng-template hamurDrawerPortal>
                    <div hamurDrawerPopup data-testid="inner">
                      <button hamurDrawerClose data-testid="inner-close">Close inner</button>
                    </div>
                  </ng-template>
                </ng-container>
              </div>
            </ng-template>
          </ng-container>`
    class Host {
      viewportClass = withState((state: { nestedDialogOpen: boolean }) =>
        state.nestedDialogOpen ? 'nested-dialog' : 'no-nested',
      )
    }
    Component({ imports: [Drawer, Dialog], template })(Host)
    return Host
  }

  it('counts a Drawer open inside a Dialog toward the Dialog', async () => {
    const { user } = await render(nested('dialog'))
    const outer = await screen.findByTestId('outer')
    expect(outer).not.toHaveAttribute('data-nested-dialog-open')
    await user.click(screen.getByTestId('inner-trigger'))
    await waitFor(() => expect(screen.getByTestId('inner')).toBeInTheDocument())
    await waitFor(() => expect(outer).toHaveAttribute('data-nested-dialog-open'))
    expect(outer.style.getPropertyValue('--nested-dialogs')).toBe('1')
    await user.click(screen.getByTestId('inner-close'))
    await waitFor(() => expect(screen.queryByTestId('inner')).toBe(null))
    await waitFor(() => expect(outer).not.toHaveAttribute('data-nested-dialog-open'))
  })

  it('counts a Dialog open inside a Drawer toward the Drawer', async () => {
    const { user } = await render(nested('drawer'))
    const viewport = await screen.findByTestId('outer-viewport')
    expect(viewport).toHaveClass('no-nested')
    await user.click(screen.getByTestId('inner-trigger'))
    await waitFor(() => expect(screen.getByTestId('inner')).toBeInTheDocument())
    await waitFor(() => expect(viewport).toHaveClass('nested-dialog'))
    await user.click(screen.getByTestId('inner-close'))
    await waitFor(() => expect(screen.queryByTestId('inner')).toBe(null))
    await waitFor(() => expect(viewport).toHaveClass('no-nested'))
  })
})

describe('Floating Panel nesting with Dialog', () => {
  function nested(outer: 'dialog' | 'panel') {
    const template =
      outer === 'dialog'
        ? `<ng-container hamurDialogRoot [defaultOpen]="true">
            <ng-template hamurDialogPortal>
              <div hamurDialogPopup data-testid="outer">
                <ng-container hamurFloatingPanelRoot>
                  <button hamurFloatingPanelTrigger data-testid="inner-trigger">Open inner</button>
                  <ng-template hamurFloatingPanelPortal>
                    <div hamurFloatingPanelPopup data-testid="inner">
                      <button hamurFloatingPanelClose data-testid="inner-close">Close inner</button>
                    </div>
                  </ng-template>
                </ng-container>
              </div>
            </ng-template>
          </ng-container>`
        : `<ng-container hamurFloatingPanelRoot [defaultOpen]="true">
            <ng-template hamurFloatingPanelPortal>
              <div hamurFloatingPanelPopup data-testid="outer">
                <ng-container hamurDialogRoot>
                  <button hamurDialogTrigger data-testid="inner-trigger">Open inner</button>
                  <ng-template hamurDialogPortal>
                    <div hamurDialogPopup data-testid="inner">
                      <button hamurDialogClose data-testid="inner-close">Close inner</button>
                    </div>
                  </ng-template>
                </ng-container>
              </div>
            </ng-template>
          </ng-container>`
    class Host {}
    Component({ imports: [Dialog, FloatingPanel], template })(Host)
    return Host
  }

  it.each([
    { name: 'a Floating Panel inside a Dialog', outer: 'dialog' as const },
    { name: 'a Dialog inside a Floating Panel', outer: 'panel' as const },
  ])('counts $name toward the outer popup', async ({ outer: kind }) => {
    const { user } = await render(nested(kind))
    const outer = await screen.findByTestId('outer')
    expect(outer).not.toHaveAttribute('data-nested-dialog-open')
    await user.click(screen.getByTestId('inner-trigger'))
    await waitFor(() => expect(screen.getByTestId('inner')).toBeInTheDocument())
    await waitFor(() => expect(outer).toHaveAttribute('data-nested-dialog-open'))
    await user.click(screen.getByTestId('inner-close'))
    await waitFor(() => expect(screen.queryByTestId('inner')).toBe(null))
    await waitFor(() => expect(outer).not.toHaveAttribute('data-nested-dialog-open'))
  })
})

describe('Floating Panel idioms', () => {
  function panel() {
    const onOpenChange = vi.fn()
    @Component({
      imports: [FloatingPanel],
      template: `<ng-container
        hamurFloatingPanelRoot
        #root="hamurFloatingPanelRoot"
        [open]="open()"
        [defaultStage]="'normal'"
        (openChange)="onOpenChange($event)"
      >
        <button hamurFloatingPanelTrigger data-testid="trigger">Open</button>
        <ng-template hamurFloatingPanelPortal>
          <div hamurFloatingPanelPopup data-testid="popup" [className]="popupClass">
            <h2 hamurFloatingPanelTitle data-testid="title">Title</h2>
            <p hamurFloatingPanelDescription data-testid="description">Description</p>
            <button hamurFloatingPanelClose data-testid="close">Close</button>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      open = signal<boolean | undefined>(undefined)
      popupClass = withState((state: { stage: string }) => `stage-${state.stage}`)
      onOpenChange = (event: { open: boolean; details: any }) =>
        onOpenChange(event.open, event.details)
    }
    return { Host, onOpenChange }
  }

  it('opens, labels the popup, gives the panel state to the class function and closes', async () => {
    const { Host, onOpenChange } = panel()
    const { user } = await render(Host)
    expect(screen.queryByTestId('popup')).toBe(null)
    await user.click(screen.getByTestId('trigger'))
    const popup = await screen.findByTestId('popup')
    expect(onOpenChange).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ reason: 'trigger-press' }),
    )
    expect(popup).toHaveAttribute('role', 'dialog')
    expect(popup).toHaveAttribute('aria-labelledby', screen.getByTestId('title').id)
    expect(popup).toHaveAttribute('aria-describedby', screen.getByTestId('description').id)
    expect(popup).toHaveClass('stage-normal')
    expect(popup).toHaveAttribute('data-topmost')
    expect(popup).toHaveAttribute('data-open')
    await user.click(screen.getByTestId('close'))
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'close-press' }),
    )
  })

  it('follows a controlled open', async () => {
    const { Host } = panel()
    const { component } = await render(Host)
    component.open.set(true)
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('data-open'))
    component.open.set(false)
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('stays open on an outside press', async () => {
    const { Host } = panel()
    const { user, component } = await render(Host)
    component.open.set(true)
    await screen.findByTestId('popup')
    await user.click(document.body)
    await flush()
    expect(screen.getByTestId('popup')).toBeInTheDocument()
  })
})

describe('Drawer asleep', () => {
  function drawers(count: number) {
    @Component({
      imports: [Drawer],
      template: `
        @for (index of indexes; track index) {
          <ng-container hamurDrawerRoot>
            <button hamurDrawerTrigger [attr.data-testid]="'trigger-' + index">Open</button>
            <ng-template hamurDrawerPortal>
              <div hamurDrawerPopup [attr.data-testid]="'popup-' + index">Content</div>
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
    const rendered = await render(drawers(count))
    const calls = added.mock.calls.length
    added.mockRestore()
    return { calls, ...rendered }
  }

  it('adds no document listener for 100 closed drawers, and the first press opens one', async () => {
    const empty = await documentListeners(0)
    const many = await documentListeners(100)
    expect(many.calls).toBe(empty.calls)
    expect(document.querySelector('[data-base-ui-portal]')).toBe(null)

    await many.user.click(screen.getByTestId('trigger-7'))
    await waitFor(() => expect(screen.getByTestId('popup-7')).toBeInTheDocument())
    expect(document.querySelectorAll('[data-base-ui-portal]')).toHaveLength(1)
  })
})
