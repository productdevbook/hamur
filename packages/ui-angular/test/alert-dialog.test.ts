import { Component, viewChild } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { AlertDialog, AlertDialogRoot, createAlertDialogHandle } from '../src/alert-dialog'
import type { AlertDialogOpenChangeEvent } from '../src/alert-dialog'
import { render, screen, waitFor } from './helpers'

const TEMPLATE = `
  <ng-container hamurAlertDialogRoot [defaultOpen]="defaultOpen" (openChange)="onOpenChange($event)">
    <button hamurAlertDialogTrigger data-testid="trigger">Open</button>
    <ng-template hamurAlertDialogPortal>
      <div hamurAlertDialogBackdrop data-testid="backdrop"></div>
      <div hamurAlertDialogViewport data-testid="viewport">
        <div hamurAlertDialogPopup data-testid="popup">
          <h2 hamurAlertDialogTitle>Title</h2>
          <p hamurAlertDialogDescription>Description</p>
          <button hamurAlertDialogClose data-testid="close">Close</button>
        </div>
      </div>
    </ng-template>
  </ng-container>
`

function create(options: { defaultOpen?: boolean } = {}) {
  const onOpenChange = vi.fn()
  @Component({ imports: [AlertDialog], template: TEMPLATE })
  class Host {
    defaultOpen = options.defaultOpen ?? false
    onOpenChange = (event: AlertDialogOpenChangeEvent) => onOpenChange(event.open, event.details)
  }
  return { Host, onOpenChange }
}

describe('AlertDialog smoke', () => {
  it('has the alertdialog role and opens and closes through the trigger and the close button', async () => {
    const { Host, onOpenChange } = create()
    const { user } = await render(Host)
    const trigger = screen.getByTestId('trigger')
    expect(screen.queryByTestId('popup')).toBe(null)
    await user.click(trigger)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    const popup = screen.getByTestId('popup')
    expect(popup).toHaveAttribute('role', 'alertdialog')
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog')
    // The attributes that select the directives do not stay in the DOM.
    expect(document.querySelector('[hamurAlertDialogTrigger], [hamurAlertDialogPopup]')).toBe(null)
    expect(popup).toHaveAttribute('aria-labelledby', screen.getByText('Title').id)
    expect(onOpenChange).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ reason: 'trigger-press' }),
    )
    await user.click(screen.getByTestId('close'))
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'close-press' }),
    )
  })

  it('is modal and ignores outside presses', async () => {
    const { Host, onOpenChange } = create({ defaultOpen: true })
    const { user } = await render(Host)
    await waitFor(() => expect(screen.getByTestId('popup')).toBeVisible())
    expect(document.querySelector('[role="presentation"][data-base-ui-inert]')).not.toBe(null)
    await user.click(document.body)
    await user.click(screen.getByTestId('viewport'))
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('popup')).toBeVisible()
    await user.keyboard('[Escape]')
    await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
    expect(onOpenChange).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'escape-key' }),
    )
  })

  it('opens from a detached trigger with a handle', async () => {
    const handle = createAlertDialogHandle()
    @Component({
      imports: [AlertDialog],
      template: `
        <button hamurAlertDialogTrigger [handle]="handle" data-testid="trigger">Open</button>
        <ng-container hamurAlertDialogRoot [handle]="handle">
          <ng-template hamurAlertDialogPortal>
            <div hamurAlertDialogPopup data-testid="popup">Content</div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {
      handle = handle
    }
    const { user } = await render(Host)
    await user.click(screen.getByTestId('trigger'))
    await waitFor(() => expect(screen.getByTestId('popup')).toHaveAttribute('role', 'alertdialog'))
    expect(handle.isOpen).toBe(true)
    expect(screen.getByTestId('trigger')).toHaveAttribute(
      'aria-controls',
      screen.getByTestId('popup').id,
    )
  })

  // Handwritten translation of 'enforces alert dialog state for handle-backed roots': React reads
  // the store through `useDialogRootContext` in a child, Angular through the exported directive.
  it('enforces alert dialog state for handle-backed roots', async () => {
    const handle = createAlertDialogHandle()
    @Component({
      imports: [AlertDialog],
      template: `
        <button hamurAlertDialogTrigger [handle]="handle" data-testid="trigger">Open</button>
        <ng-container hamurAlertDialogRoot #root="hamurAlertDialogRoot" [handle]="handle">
          <ng-template hamurAlertDialogPortal>
            <div hamurAlertDialogPopup data-testid="popup">Content</div>
          </ng-template>
        </ng-container>
      `,
    })
    class Host {
      handle = handle
      readonly rootRef = viewChild.required<AlertDialogRoot>('root')
    }
    const { user, component } = await render(Host)
    const store = component.rootRef().store
    expect(store.select('modal')).toBe(true)
    expect(store.select('disablePointerDismissal')).toBe(true)
    expect(store.select('role')).toBe('alertdialog')

    await user.click(screen.getByTestId('trigger'))
    expect(await screen.findByRole('alertdialog')).not.toBe(null)
    expect(handle.isOpen).toBe(true)

    await user.click(screen.getByRole('presentation', { hidden: true }))
    expect(screen.queryByRole('alertdialog')).not.toBe(null)
    expect(handle.isOpen).toBe(true)
  })
})
