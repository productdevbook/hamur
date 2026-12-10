import { Component, signal } from '@angular/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Button } from '../../angular/button/button.ts'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from '../../angular/dialog/dialog.ts'
import { buttonVariants } from '../../styles/button.ts'
import {
  dialogContentClassName,
  dialogContentCloseClassName,
  dialogDescriptionClassName,
  dialogFooterClassName,
  dialogHeaderClassName,
  dialogOverlayClassName,
  dialogTitleClassName,
} from '../../styles/dialog.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
]

const options = {
  contentClose: signal(true),
  footerClose: signal(false),
  contentClass: signal(''),
  onOpenChange: vi.fn(),
}

@Component({
  imports: parts,
  template: `
    <ng-container uiDialog (openChange)="onOpenChange($event.open, $event.details)">
      <button uiDialogTrigger data-testid="trigger">Open</button>
      <ng-template uiDialogPortal>
        <div uiDialogOverlay></div>
        <div
          uiDialogContent
          data-testid="content"
          [showCloseButton]="contentClose()"
          [class]="contentClass()"
        >
          <div uiDialogHeader data-testid="header">
            <h2 uiDialogTitle>Edit profile</h2>
            <p uiDialogDescription>Make changes to your profile.</p>
          </div>
          <div uiDialogFooter data-testid="footer" [showCloseButton]="footerClose()">
            <button uiDialogClose data-testid="cancel">Cancel</button>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
class Example {
  contentClose = options.contentClose
  footerClose = options.footerClose
  contentClass = options.contentClass
  onOpenChange = options.onOpenChange
}

async function renderDialog(
  set: { contentClose?: boolean; footerClose?: boolean; contentClass?: string } = {},
) {
  options.contentClose.set(set.contentClose ?? true)
  options.footerClose.set(set.footerClose ?? false)
  options.contentClass.set(set.contentClass ?? '')
  options.onOpenChange.mockReset()
  return render(Example)
}

const query = (selector: string) => document.querySelector<HTMLElement>(selector)
const get = (selector: string) => {
  const element = query(selector)
  expect(element).not.toBeNull()
  return element!
}

/** `vi.waitFor` that runs change detection before each try. */
function waitFor<T>(callback: () => T) {
  return vi.waitFor(async () => {
    await flush()
    return callback()
  })
}

async function open() {
  const trigger = get('[data-testid="trigger"]')
  trigger.focus()
  trigger.click()
  await waitFor(() => get('[data-slot="dialog-content"]'))
  await flush()
  return trigger
}

describe('Dialog', () => {
  it('renders the trigger with data-slot and no popup while closed', async () => {
    await renderDialog()
    const trigger = get('[data-testid="trigger"]')
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger).toHaveAttribute('data-slot', 'dialog-trigger')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(query('[data-slot="dialog-content"]')).toBeNull()
  })

  it('opens from the trigger with the parts, their data-slot and classes', async () => {
    await renderDialog()
    const trigger = await open()
    expect(trigger).toHaveAttribute('aria-expanded', 'true')

    const content = get('[data-slot="dialog-content"]')
    expect(content).toHaveAttribute('data-testid', 'content')
    expect(content).toHaveAttribute('role', 'dialog')
    expect(content).toHaveAttribute('data-open', '')
    expect(classes(content)).toEqual(classesOf(dialogContentClassName))

    const portal = get('[data-base-ui-portal]')
    expect(portal).toContainElement(content)
    const overlay = get('[data-slot="dialog-overlay"]')
    expect(portal).toContainElement(overlay)
    expect(overlay).toHaveAttribute('data-open', '')
    expect(classes(overlay)).toEqual(classesOf(dialogOverlayClassName))

    const title = get('[data-slot="dialog-title"]')
    expect(title.tagName).toBe('H2')
    expect(classes(title)).toEqual(classesOf(dialogTitleClassName))
    expect(content).toHaveAttribute('aria-labelledby', title.id)
    const description = get('[data-slot="dialog-description"]')
    expect(description.tagName).toBe('P')
    expect(classes(description)).toEqual(classesOf(dialogDescriptionClassName))
    expect(content).toHaveAttribute('aria-describedby', description.id)

    expect(get('[data-slot="dialog-header"]')).toHaveAttribute('data-testid', 'header')
    expect(classes(get('[data-slot="dialog-header"]'))).toEqual(classesOf(dialogHeaderClassName))
    expect(classes(get('[data-slot="dialog-footer"]'))).toEqual(classesOf(dialogFooterClassName))
    expect(get('[data-testid="cancel"]')).toHaveAttribute('data-slot', 'dialog-close')
    // The footer adds no close Button of its own unless showCloseButton is set.
    expect(get('[data-slot="dialog-footer"]').lastElementChild).toBe(get('[data-testid="cancel"]'))
  })

  it('renders open and closed without an Angular error or warning', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await renderDialog({ footerClose: true })
    await open()
    get('[data-testid="cancel"]').click()
    await waitFor(() => expect(query('[data-slot="dialog-content"]')).toBeNull())
    expect(error).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
  })

  it('renders the corner close button as a ghost icon Button with a hidden label', async () => {
    await renderDialog()
    await open()
    const content = get('[data-slot="dialog-content"]')
    const close = content.querySelector<HTMLElement>(':scope > [data-slot="dialog-close"]')!
    expect(close).not.toBeNull()
    expect(close.tagName).toBe('BUTTON')
    expect(classes(close)).toEqual(
      classesOf(
        cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), dialogContentCloseClassName),
      ),
    )
    expect(close.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(close.querySelector('span')).toHaveClass('sr-only')
    expect(close).toHaveTextContent('Close')
  })

  it('leaves the corner close button out with showCloseButton false', async () => {
    await renderDialog({ contentClose: false })
    await open()
    const content = get('[data-slot="dialog-content"]')
    expect(content.querySelector(':scope > [data-slot="dialog-close"]')).toBeNull()
  })

  it('adds an outline close Button to the footer with showCloseButton', async () => {
    await renderDialog({ footerClose: true })
    await open()
    const footer = get('[data-slot="dialog-footer"]')
    const close = footer.lastElementChild as HTMLElement
    expect(close).toHaveTextContent('Close')
    expect(close).toHaveAttribute('data-slot', 'button')
    expect(classes(close)).toEqual(classesOf(cn(buttonVariants({ variant: 'outline' }))))
    close.click()
    await waitFor(() => expect(query('[data-slot="dialog-content"]')).toBeNull())
  })

  it('merges a class on the content with cn', async () => {
    await renderDialog({ contentClass: 'sm:max-w-sm p-4' })
    await open()
    const content = get('[data-slot="dialog-content"]')
    expect(content).toHaveClass('sm:max-w-sm', 'p-4', 'fixed')
    expect(content).not.toHaveClass('sm:max-w-md', 'p-6')
  })

  it('keeps the part data-slot when a Button styles a trigger or close', async () => {
    @Component({
      // Button last: its own host attribute would win a plain attribute conflict.
      imports: [Dialog, DialogTrigger, DialogPortal, DialogContent, DialogClose, Button],
      template: `
        <ng-container uiDialog>
          <button uiDialogTrigger uiButton [variant]="'outline'">Open</button>
          <ng-template uiDialogPortal>
            <div uiDialogContent [showCloseButton]="false">
              <button uiDialogClose uiButton [variant]="'secondary'">Done</button>
            </div>
          </ng-template>
        </ng-container>
      `,
    })
    class Styled {}
    await render(Styled)
    const trigger = get('[data-slot="dialog-trigger"]')
    expect(classes(trigger)).toEqual(classesOf(cn(buttonVariants({ variant: 'outline' }))))
    trigger.click()
    const close = await waitFor(() => get('[data-slot="dialog-close"]'))
    expect(classes(close)).toEqual(classesOf(cn(buttonVariants({ variant: 'secondary' }))))
    close.click()
    await waitFor(() => expect(query('[data-slot="dialog-content"]')).toBeNull())
  })

  it('moves focus into the popup and back to the trigger when the close button closes it', async () => {
    await renderDialog()
    const trigger = await open()
    const content = get('[data-slot="dialog-content"]')
    await waitFor(() => expect(content).toContainElement(document.activeElement as HTMLElement))

    get('[data-testid="cancel"]').click()
    await waitFor(() => expect(query('[data-slot="dialog-content"]')).toBeNull())
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('closes on Escape and returns focus to the trigger', async () => {
    await renderDialog()
    const trigger = await open()
    const content = get('[data-slot="dialog-content"]')
    await waitFor(() => expect(content).toContainElement(document.activeElement as HTMLElement))
    expect(trigger).not.toHaveFocus()
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
    await waitFor(() => expect(query('[data-slot="dialog-content"]')).toBeNull())
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('closes from the corner close button and reports the change', async () => {
    await renderDialog()
    await open()
    expect(options.onOpenChange).toHaveBeenLastCalledWith(true, expect.anything())
    get('[data-slot="dialog-content"] > [data-slot="dialog-close"]').click()
    await waitFor(() => expect(query('[data-slot="dialog-content"]')).toBeNull())
    expect(options.onOpenChange).toHaveBeenLastCalledWith(false, expect.anything())
  })

  it('follows a controlled open input', async () => {
    const isOpen = signal(false)
    @Component({
      imports: [Dialog, DialogTrigger, DialogPortal, DialogContent, DialogTitle],
      template: `
        <ng-container uiDialog [open]="isOpen()" (openChange)="isOpen.set($event.open)">
          <button uiDialogTrigger>Open</button>
          <ng-template uiDialogPortal>
            <div uiDialogContent><h2 uiDialogTitle>Title</h2></div>
          </ng-template>
        </ng-container>
      `,
    })
    class Controlled {
      isOpen = isOpen
    }
    await render(Controlled)
    expect(query('[data-slot="dialog-content"]')).toBeNull()
    isOpen.set(true)
    await waitFor(() => get('[data-slot="dialog-content"]'))
    get('[data-slot="dialog-content"] > [data-slot="dialog-close"]').click()
    await waitFor(() => expect(isOpen()).toBe(false))
    await waitFor(() => expect(query('[data-slot="dialog-content"]')).toBeNull())
    get('[data-slot="dialog-trigger"]').click()
    await waitFor(() => expect(isOpen()).toBe(true))
  })
})
