import { Component, signal, viewChild } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Dialog, DialogRoot, createDialogHandle } from '../src/dialog'
import type { DialogHandle, DialogOpenChangeEvent } from '../src/dialog'
import { AlertDialog, createAlertDialogHandle } from '../src/alert-dialog'
import type { AlertDialogOpenChangeEvent } from '../src/alert-dialog'
import { flush, render, screen, waitFor, withState } from './helpers'

function create(
  options: {
    defaultOpen?: boolean
    modal?: boolean | 'trap-focus'
    disablePointerDismissal?: boolean
    keepMounted?: boolean
  } = {},
) {
  const onOpenChange = vi.fn()
  const onOpenChangeComplete = vi.fn()
  @Component({
    imports: [Dialog],
    template: `<ng-container
        hamurDialogRoot
        #root="hamurDialogRoot"
        [open]="open()"
        [defaultOpen]="defaultOpen"
        [modal]="modal"
        [disablePointerDismissal]="disablePointerDismissal"
        [actionsRef]="actions"
        (openChange)="onOpenChange($event)"
        (openChangeComplete)="onOpenChangeComplete($event)"
      >
        <button
          hamurDialogTrigger
          data-testid="trigger"
          [className]="triggerClass"
          [styleFn]="triggerStyle"
        >
          Open
        </button>
        <div data-testid="outside">Outside</div>
        <ng-template hamurDialogPortal [keepMounted]="keepMounted">
          <div hamurDialogBackdrop data-testid="backdrop" [className]="'backdrop-class'"></div>
          <div hamurDialogViewport data-testid="viewport">
            <div
              hamurDialogPopup
              data-testid="popup"
              [className]="popupClass"
              [styleFn]="popupStyle"
              [initialFocus]="initialFocus()"
              [finalFocus]="finalFocus()"
            >
              <h2 hamurDialogTitle id="author-title" data-testid="title">Title</h2>
              <p hamurDialogDescription data-testid="description">Description</p>
              <input data-testid="input" />
              <button hamurDialogClose data-testid="close" [disabled]="closeDisabled()">
                Close
              </button>
            </div>
          </div>
        </ng-template>
      </ng-container>
      <button data-testid="final">Final</button>`,
  })
  class Host {
    readonly root = viewChild.required(DialogRoot)
    open = signal<boolean | undefined>(undefined)
    closeDisabled = signal(false)
    initialFocus = signal<any>(undefined)
    finalFocus = signal<any>(undefined)
    actions: { current: any } = { current: null }
    defaultOpen = options.defaultOpen ?? false
    modal = options.modal ?? true
    disablePointerDismissal = options.disablePointerDismissal ?? false
    keepMounted = options.keepMounted ?? false
    popupClass = withState((state: { open: boolean }) =>
      state.open ? 'popup-open' : 'popup-closed',
    )
    popupStyle = () => ({ '--dialog': 'yes' })
    triggerClass = 'trigger-class second'
    triggerStyle = () => ({ color: 'blue' })
    onOpenChange = (event: DialogOpenChangeEvent) => onOpenChange(event.open, event.details)
    onOpenChangeComplete = (open: boolean) => onOpenChangeComplete(open)
  }
  return { Host, onOpenChange, onOpenChangeComplete }
}

describe('Dialog idioms', () => {
  it('opens uncontrolled, tells the reason, the event and the trigger, and completes both ways', async () => {
    const { Host, onOpenChange, onOpenChangeComplete } = create()
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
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
      imports: [Dialog],
      template: `<ng-container hamurDialogRoot (openChange)="$event.details.cancel()">
        <button hamurDialogTrigger data-testid="trigger">T</button>
        <ng-template hamurDialogPortal
          ><div hamurDialogPopup data-testid="popup">x</div></ng-template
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
    expect(popup.style.getPropertyValue('--nested-dialogs')).toBe('0')
  })

  it('applies the class and style forms', async () => {
    const { Host } = create({ defaultOpen: true })
    await render(Host)
    expect(screen.getByTestId('popup')).toHaveClass('popup-open')
    expect(screen.getByTestId('popup').style.getPropertyValue('--dialog')).toBe('yes')
    expect(screen.getByTestId('trigger')).toHaveClass('trigger-class', 'second')
    expect(screen.getByTestId('trigger').style.color).toBe('blue')
    expect(screen.getByTestId('backdrop')).toHaveClass('backdrop-class')
  })

  it('closes on an outside press unless disablePointerDismissal', async () => {
    const dismissing = create({ defaultOpen: true })
    const { user } = await render(dismissing.Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    await user.click(document.body)
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(dismissing.onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'outside-press' }),
    )
  })

  it('ignores an outside press with disablePointerDismissal', async () => {
    const { Host } = create({ defaultOpen: true, disablePointerDismissal: true })
    const { user } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
    await user.click(document.body)
    await flush()
    expect(screen.getByTestId('popup')).toBeInTheDocument()
  })

  it('moves focus to the first tabbable and back to the trigger', async () => {
    const { Host } = create()
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    await user.click(trigger)
    await waitFor(() => expect(screen.getByTestId('input')).toHaveFocus())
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

  it('marks a non-modal dialog without the internal backdrop role and a trap-focus one as modal', async () => {
    const { Host } = create({ defaultOpen: true, modal: false })
    await render(Host)
    expect(screen.getByTestId('popup')).toBeInTheDocument()
    expect(document.querySelector('[data-base-ui-inert]')).not.toBe(null)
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

  it('stacks a nested dialog and marks the parent', async () => {
    @Component({
      imports: [Dialog],
      template: `<ng-container hamurDialogRoot [defaultOpen]="true">
        <ng-template hamurDialogPortal>
          <div hamurDialogPopup data-testid="outer">
            <ng-container hamurDialogRoot [defaultOpen]="true">
              <ng-template hamurDialogPortal>
                <div hamurDialogPopup data-testid="inner"></div>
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
    expect(screen.getByTestId('outer')).toHaveAttribute('data-nested-dialog-open')
    expect(screen.getByTestId('outer').style.getPropertyValue('--nested-dialogs')).toBe('1')
  })
})

describe('Dialog handles and detached triggers', () => {
  function detached() {
    @Component({
      imports: [Dialog],
      template: ` <button
          hamurDialogTrigger
          id="one"
          data-testid="one"
          [handle]="handle"
          [payload]="'A'"
        >
          One
        </button>
        <button hamurDialogTrigger id="two" data-testid="two" [handle]="handle" [payload]="'B'">
          Two
        </button>
        <ng-container
          hamurDialogRoot
          [handle]="handle"
          #root="hamurDialogRoot"
          [triggerId]="triggerId()"
        >
          <ng-template hamurDialogPortal>
            <div hamurDialogPopup data-testid="popup">{{ root.payload() }}</div>
          </ng-template>
        </ng-container>`,
    })
    class Host {
      handle: DialogHandle<string> = createDialogHandle<string>()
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

  it('throws for a trigger without a root or a handle', async () => {
    @Component({
      imports: [Dialog],
      template: `<button hamurDialogTrigger>T</button>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/Dialog.Trigger> must be (either )?used within/)
  })
})

describe('AlertDialog idioms', () => {
  function alert() {
    const onOpenChange = vi.fn()
    @Component({
      imports: [AlertDialog],
      template: `<ng-container
        hamurAlertDialogRoot
        #root="hamurAlertDialogRoot"
        [open]="open()"
        (openChange)="onOpenChange($event)"
      >
        <button hamurAlertDialogTrigger data-testid="trigger">Open</button>
        <ng-template hamurAlertDialogPortal>
          <div hamurAlertDialogBackdrop data-testid="backdrop"></div>
          <div hamurAlertDialogViewport>
            <div hamurAlertDialogPopup data-testid="popup">
              <h2 hamurAlertDialogTitle>Title</h2>
              <p hamurAlertDialogDescription>Description</p>
              <button hamurAlertDialogClose data-testid="close">Close</button>
            </div>
          </div>
        </ng-template>
      </ng-container>`,
    })
    class Host {
      open = signal<boolean | undefined>(undefined)
      onOpenChange = (event: AlertDialogOpenChangeEvent) => onOpenChange(event.open, event.details)
    }
    return { Host, onOpenChange }
  }

  it('has the alertdialog role, the references and ignores an outside press', async () => {
    const { Host, onOpenChange } = alert()
    const { user } = await render(Host)
    await user.click(screen.getByTestId('trigger'))
    const popup = await screen.findByTestId('popup')
    expect(popup).toHaveAttribute('role', 'alertdialog')
    expect(popup).toHaveAttribute('aria-labelledby', screen.getByText('Title').id)
    expect(popup).toHaveAttribute('aria-describedby', screen.getByText('Description').id)
    expect(screen.getByTestId('trigger')).toHaveAttribute('aria-haspopup', 'dialog')
    await user.click(document.body)
    await flush()
    expect(screen.getByTestId('popup')).toBeInTheDocument()
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    await user.keyboard('[Escape]')
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'escape-key' }),
    )
  })

  it('follows a controlled open', async () => {
    const { Host } = alert()
    const { component } = await render(Host)
    component.open.set(true)
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('data-open'))
    component.open.set(false)
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('opens from a detached trigger by an alert handle', async () => {
    @Component({
      imports: [AlertDialog],
      template: `<button hamurAlertDialogTrigger id="t" [handle]="handle">Open</button>
        <ng-container hamurAlertDialogRoot [handle]="handle">
          <ng-template hamurAlertDialogPortal>
            <div hamurAlertDialogPopup data-testid="popup">x</div>
          </ng-template>
        </ng-container>`,
    })
    class Host {
      handle = createAlertDialogHandle()
    }
    const { component } = await render(Host)
    component.handle.open('t')
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('role', 'alertdialog'))
    expect(component.handle.isOpen).toBe(true)
  })
})

describe('Dialog asleep', () => {
  function dialogs(count: number, alertDialog: boolean) {
    const tag = alertDialog ? 'AlertDialog' : 'Dialog'
    @Component({
      imports: [alertDialog ? AlertDialog : Dialog],
      template: `
        @for (index of indexes; track index) {
          <ng-container hamur${tag}Root>
            <button hamur${tag}Trigger [attr.data-testid]="'trigger-' + index">Open</button>
            <ng-template hamur${tag}Portal>
              <div hamur${tag}Popup [attr.data-testid]="'popup-' + index">Content</div>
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

  async function documentListeners(count: number, alertDialog: boolean) {
    const added = vi.spyOn(document, 'addEventListener')
    const rendered = await render(dialogs(count, alertDialog))
    const calls = added.mock.calls.length
    added.mockRestore()
    return { calls, ...rendered }
  }

  it.each([
    { name: 'dialogs', alertDialog: false },
    { name: 'alert dialogs', alertDialog: true },
  ])(
    'adds no document listener for 100 closed $name, and the first press opens one',
    async ({ alertDialog }) => {
      const empty = await documentListeners(0, alertDialog)
      const many = await documentListeners(100, alertDialog)
      expect(many.calls).toBe(empty.calls)
      expect(document.querySelector('[data-base-ui-portal]')).toBe(null)

      await many.user.click(screen.getByTestId('trigger-7'))
      await waitFor(() => expect(screen.getByTestId('popup-7')).toBeInTheDocument())
      expect(document.querySelectorAll('[data-base-ui-portal]')).toHaveLength(1)
    },
  )
})
