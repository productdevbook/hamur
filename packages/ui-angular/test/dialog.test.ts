import { Component, afterNextRender, signal, viewChild } from '@angular/core'
import { SCROLL_LOCKER } from '@hamur/ui-dom/popups/scrollLock'
import { describe, expect, it, vi } from 'vitest'
import { Dialog, createDialogHandle } from '../src/dialog'
import type { DialogChangeEventDetails, DialogOpenChangeEvent, DialogRoot } from '../src/dialog'
import { isJSDOM, render, screen, waitFor } from './helpers'

const TEMPLATE = `
  <ng-container hamurDialogRoot #dialog="hamurDialogRoot"
    [open]="open()" [defaultOpen]="defaultOpen" [modal]="modal"
    (openChange)="onOpenChange($event)">
    <button hamurDialogTrigger data-testid="trigger">Open</button>
    <ng-template hamurDialogPortal [keepMounted]="keepMounted" [container]="container()">
      <div hamurDialogBackdrop data-testid="backdrop"></div>
      <div hamurDialogViewport data-testid="viewport">
        <div hamurDialogPopup data-testid="popup">
          <h2 hamurDialogTitle>Title</h2>
          <p hamurDialogDescription>Description</p>
          <button hamurDialogClose data-testid="close">Close</button>
        </div>
      </div>
    </ng-template>
  </ng-container>
`

function create(options: { defaultOpen?: boolean; keepMounted?: boolean; modal?: boolean } = {}) {
  const onOpenChange = vi.fn()
  @Component({ imports: [Dialog], template: TEMPLATE })
  class Host {
    open = signal<boolean | undefined>(undefined)
    container = signal<any>(undefined)
    defaultOpen = options.defaultOpen ?? false
    keepMounted = options.keepMounted ?? false
    modal = options.modal ?? true
    onOpenChange = (event: DialogOpenChangeEvent) => onOpenChange(event.open, event.details)
  }
  return { Host, onOpenChange }
}

describe('Dialog smoke', () => {
  it('opens and closes through the trigger and the close button', async () => {
    const { Host, onOpenChange } = create()
    const { user } = await render(Host)
    expect(screen.queryByTestId('popup')).toBe(null)
    const trigger = screen.getByTestId('trigger')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await user.click(trigger)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(onOpenChange).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ reason: 'trigger-press' }),
    )
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const popup = screen.getByTestId('popup')
    expect(popup).toHaveAttribute('role', 'dialog')
    expect(popup).toHaveAttribute('aria-labelledby', screen.getByText('Title').id)
    expect(popup).toHaveAttribute('aria-describedby', screen.getByText('Description').id)
    expect(trigger).toHaveAttribute('aria-controls', popup.id)
    // Portaled into the body, inside a div the directive creates.
    expect(popup.closest('[data-base-ui-portal]')?.parentElement).toBe(document.body)
    await user.click(screen.getByTestId('close'))
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'close-press' }),
    )
    expect(document.querySelector('[data-base-ui-portal]')).toBe(null)
  })

  it('moves focus into the popup and returns it to the trigger', async () => {
    const { Host } = create()
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    await user.click(trigger)
    // Initial focus goes to the first tabbable element of the popup.
    await waitFor(() => expect(screen.getByTestId('close')).toHaveFocus())
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('supports a controlled open', async () => {
    const { Host, onOpenChange } = create()
    const { user, component } = await render(Host)
    component.open.set(false)
    await user.click(screen.getByTestId('trigger'))
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('popup')).toBe(null)
    component.open.set(true)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    component.open.set(false)
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('renders open from the start with defaultOpen, and the backdrop and viewport with it', async () => {
    const { Host } = create({ defaultOpen: true })
    await render(Host)
    expect(screen.getByTestId('popup')).toBeVisible()
    expect(screen.getByTestId('backdrop')).toHaveAttribute('role', 'presentation')
    expect(screen.getByTestId('viewport')).toHaveAttribute('role', 'presentation')
    expect(screen.getByTestId('popup')).toHaveAttribute('data-open')
  })

  it('keeps a keepMounted portal hidden while closed', async () => {
    const { Host } = create({ keepMounted: true })
    const { user } = await render(Host)
    expect(screen.getByTestId('popup')).toHaveAttribute('hidden')
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('popup')).not.toHaveAttribute('hidden'))
  })

  it('keeps the injection context of the template after the portal moved the content', async () => {
    @Component({
      selector: 'app-inner',
      template: 'inner',
    })
    class Inner {}
    @Component({
      imports: [Dialog, Inner],
      template: `
        <ng-container hamurDialogRoot [defaultOpen]="true">
          <ng-template hamurDialogPortal>
            <div hamurDialogPopup data-testid="popup"><app-inner /></div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('popup')).toHaveTextContent('inner')
    expect(screen.getByTestId('popup')).toHaveAttribute('role', 'dialog')
  })

  it('stacks nested dialogs and closes the topmost on Escape', async () => {
    @Component({
      imports: [Dialog],
      template: `
        <ng-container hamurDialogRoot [defaultOpen]="true">
          <ng-template hamurDialogPortal>
            <div hamurDialogPopup data-testid="outer">
              <ng-container hamurDialogRoot>
                <button hamurDialogTrigger data-testid="inner-trigger">Inner</button>
                <ng-template hamurDialogPortal>
                  <div hamurDialogBackdrop data-testid="inner-backdrop"></div>
                  <div hamurDialogPopup data-testid="inner"></div>
                </ng-template>
              </ng-container>
            </div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {}
    const { user } = await render(Host)
    await user.click(screen.getByTestId('inner-trigger'))
    await waitFor(() => expect(screen.getByTestId('inner')).toBeVisible())
    expect(screen.getByTestId('outer')).toHaveAttribute('data-nested-dialog-open')
    expect(screen.getByTestId('outer').style.getPropertyValue('--nested-dialogs')).toBe('1')
    expect(screen.getByTestId('inner')).toHaveAttribute('data-nested')
    // A nested dialog renders no backdrop.
    expect(screen.queryByTestId('inner-backdrop')).toBe(null)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByTestId('inner')).toBe(null))
    expect(screen.getByTestId('outer')).toBeVisible()
  })

  it('opens from a detached trigger through a handle and passes the payload', async () => {
    const handle = createDialogHandle<string>()
    @Component({
      imports: [Dialog],
      template: `
        <button hamurDialogTrigger [handle]="handle" payload="hello" data-testid="detached">
          Open
        </button>
        <ng-container hamurDialogRoot [handle]="handle" #dialog="hamurDialogRoot">
          <ng-template hamurDialogPortal>
            <div hamurDialogPopup data-testid="popup">{{ dialog.payload() }}</div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {
      handle = handle
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('detached'))
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveTextContent('hello'))
    expect(handle.isOpen).toBe(true)
    handle.close()
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
  })

  it('portals into a container ref and follows it when it is replaced', async () => {
    const first = document.createElement('section')
    const second = document.createElement('section')
    document.body.append(first, second)
    const { Host } = create({ defaultOpen: true })
    const { component } = await render(Host)
    component.container.set({ current: first })
    await waitFor(() => expect(first.querySelector('[data-testid=popup]')).not.toBe(null))
    component.container.set({ current: second })
    await waitFor(() => expect(second.querySelector('[data-testid=popup]')).not.toBe(null))
    expect(first.querySelector('[data-testid=popup]')).toBe(null)
    first.remove()
    second.remove()
  })

  it('is destroyed while open without errors and removes its DOM', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    @Component({
      imports: [Dialog],
      template: `
        @if (show()) {
          <ng-container hamurDialogRoot [defaultOpen]="true">
            <ng-template hamurDialogPortal>
              <div hamurDialogPopup data-testid="popup"></div>
            </ng-template>
          </ng-container>
        }
      `,
    })
    class Host {
      show = signal(true)
    }
    const { component, flush } = await render(Host)
    expect(screen.getByTestId('popup')).toBeVisible()
    component.show.set(false)
    await flush()
    expect(screen.queryByTestId('popup')).toBe(null)
    expect(document.querySelector('[data-base-ui-portal]')).toBe(null)
    expect(document.querySelector('[data-base-ui-focus-guard]')).toBe(null)
    // The scroll lock of the open modal dialog is released with it.
    expect((SCROLL_LOCKER as unknown as { lockCount: number }).lockCount).toBe(0)
    expect(error).not.toHaveBeenCalled()
  })

  // Handwritten translations of upstream tests that read the store through a React context hook
  // (`useDialogRootContext` in a child component). The assertions are upstream's.
  describe('internal openchange event (translated from DialogRoot.test.tsx)', () => {
    function createSpy(onOpenChange: (open: boolean, details: DialogChangeEventDetails) => void) {
      const internal = vi.fn()
      @Component({
        imports: [Dialog],
        template: `
          <ng-container
            hamurDialogRoot
            #dialog="hamurDialogRoot"
            [defaultOpen]="true"
            (openChange)="change($event)"
          >
            <ng-template hamurDialogPortal>
              <div hamurDialogPopup>
                <p>Dialog content</p>
                <button hamurDialogClose>Close</button>
              </div>
            </ng-template>
          </ng-container>
        `,
      })
      class Host {
        readonly dialog = viewChild.required<DialogRoot>('dialog')
        change = (event: DialogOpenChangeEvent) => onOpenChange(event.open, event.details)
        constructor() {
          afterNextRender(() => this.dialog().store.context.events.on('openchange', internal))
        }
      }
      return { Host, internal }
    }

    it('emits a single internal openchange when closing on Escape', async () => {
      const { Host, internal } = createSpy(() => {})
      const { user } = await render(Host)
      await user.keyboard('[Escape]')
      await waitFor(() => expect(screen.queryByRole('dialog')).toBe(null))
      expect(internal.mock.calls.length).toBe(1)
      expect(internal.mock.calls[0][0]).toMatchObject({ open: false, reason: 'escape-key' })
    })

    it('does not emit internal openchange when an Escape close is canceled', async () => {
      const { Host, internal } = createSpy((open, details) => {
        if (!open) {
          details.cancel()
        }
      })
      const { user } = await render(Host)
      await user.keyboard('[Escape]')
      expect(screen.queryByRole('dialog')).not.toBe(null)
      expect(internal.mock.calls.length).toBe(0)
    })
  })

  it.skipIf(isJSDOM)('waits for the exit transition to finish before unmounting', async () => {
    ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = false
    const ended = vi.fn()
    @Component({
      imports: [Dialog],
      template: `
        <style>
          .dialog {
            opacity: 0;
            transition: opacity 200ms;
          }
          .dialog[data-open] {
            opacity: 1;
          }
        </style>
        <ng-container hamurDialogRoot [open]="open()" [modal]="false">
          <button hamurDialogTrigger>Open</button>
          <ng-template hamurDialogPortal [keepMounted]="true">
            <div
              hamurDialogPopup
              class="dialog"
              data-testid="popup"
              (transitionend)="ended()"
            ></div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {
      open = signal(true)
      ended = ended
    }
    const { component, app } = await render(Host)
    // A transition needs a rendered frame before the change it animates.
    await new Promise((resolve) => requestAnimationFrame(resolve))
    await new Promise((resolve) => setTimeout(resolve, 0))
    component.open.set(false)
    app.tick()
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('hidden'))
    expect(ended).toHaveBeenCalledTimes(1)
  })
})

describe('Dialog markup parity with upstream', () => {
  it('leaves the empty internal backdrop of a modal dialog without aria-hidden', async () => {
    const { Host } = create({ defaultOpen: true, modal: true })
    await render(Host)
    const internal = screen
      .getByTestId('popup')
      .closest('[data-base-ui-portal]')!
      .querySelector('[role="presentation"][data-base-ui-inert]')
    expect(internal).not.toBe(null)
    expect(internal).toBeEmptyDOMElement()
    expect(internal).not.toHaveAttribute('aria-hidden')
  })

  it('marks the outside guards and the aria-owns owner of a non-modal dialog inert', async () => {
    const { Host } = create({ modal: false })
    const { container, component, user } = await render(Host)
    // Into the element it is declared in, the guards are siblings of the portal node, so each
    // one is marked on its own rather than through a marked ancestor.
    component.container.set({ current: container })
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(container.querySelector('[data-base-ui-portal]')).not.toBe(null))
    const portal = container.querySelector('[data-base-ui-portal]')!
    const following = () => {
      const siblings = Array.from(container.children)
      return siblings.slice(siblings.indexOf(portal) + 1)
    }
    await waitFor(() => expect(following()).toHaveLength(3))
    const after = following()
    expect(after.map((el) => el.getAttribute('data-type') ?? el.getAttribute('aria-owns'))).toEqual(
      ['outside', portal.id, 'outside'],
    )
    for (const element of after) {
      await waitFor(() => expect(element).toHaveAttribute('data-base-ui-inert'))
    }
  })
})
