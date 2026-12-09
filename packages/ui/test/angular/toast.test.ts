import { Component } from '@angular/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  Toast,
  ToastClose,
  ToastContent,
  ToastDescription,
  ToastPortal,
  ToastProvider,
  ToastTitle,
  ToastViewport,
  Toaster,
  createToastManager,
  toast,
  useToastManager,
} from '../../angular/toast/toast.ts'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/toast.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

type Manager = ReturnType<typeof createToastManager>

// A fresh manager per test, which the hosts below read.
let manager: Manager

async function show(options: Parameters<Manager['add']>[0], target: Manager = manager) {
  target.add(options)
  await flush()
}

/** Waits for a part to be in the document (the portal and the toasts mount after a pass). */
function mounted(name: string) {
  return vi.waitFor(async () => {
    await flush()
    const element = slot(name)
    expect(element).not.toBe(null)
    return element!
  })
}

function toasts() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="toast"]')]
}

@Component({
  selector: 'ui-toaster-host',
  imports: [Toaster],
  template: `<div uiToaster [toastManager]="manager"></div>`,
})
class ToasterHost {
  protected readonly manager = manager
}

@Component({
  selector: 'ui-default-toaster-host',
  imports: [Toaster],
  template: `<div uiToaster></div>`,
})
class DefaultToasterHost {}

// Reads the provider above it: content written inside `uiToaster`.
@Component({
  selector: '[uiToasterChild]',
  template: `<span data-testid="toast-count">{{ toastManager.toasts().length }}</span>`,
})
class ToasterChild {
  protected readonly toastManager = useToastManager()
}

@Component({
  selector: 'ui-toaster-content-host',
  imports: [Toaster, ToasterChild],
  template: `<div uiToaster [toastManager]="manager"><div uiToasterChild></div></div>`,
})
class ToasterContentHost {
  protected readonly manager = manager
}

// The parts composed by hand, each with a class, as React's test composes them.
@Component({
  selector: '[uiTestList]',
  imports: [Toast, ToastClose, ToastContent, ToastDescription, ToastTitle],
  template: `
    @for (item of toastManager.toasts(); track item.id) {
      <div uiToast [toast]="item" [class]="'mt-7'">
        <div uiToastContent [class]="'mt-7'">
          <div uiToastTitle [class]="'mt-7'"></div>
          <div uiToastDescription [class]="'mt-7'"></div>
          <button uiToastClose [class]="'mt-7'"></button>
        </div>
      </div>
    }
  `,
})
class List {
  protected readonly toastManager = useToastManager()
}

@Component({
  selector: 'ui-composed-host',
  imports: [List, ToastPortal, ToastProvider, ToastViewport],
  template: `
    <ng-container uiToastProvider [toastManager]="manager">
      <ng-template uiToastPortal>
        <div uiToastViewport [class]="'mt-7'"><div uiTestList></div></div>
      </ng-template>
    </ng-container>
  `,
})
class ComposedHost {
  protected readonly manager = manager
}

async function renderToaster() {
  manager = createToastManager()
  await render(ToasterHost)
  await mounted('toast-viewport')
}

describe('Toast', () => {
  it('Toaster shows an added toast with its parts, data-slots and classes', async () => {
    await renderToaster()
    expect(toasts()).toEqual([])

    await show({ title: 'Saved', description: 'Your changes were saved.' })
    const root = await mounted('toast')
    expect(classes(root)).toEqual(classesOf(styles.toastClassName))
    expect(slot('toast-portal')).not.toBe(null)
    expect(classes(slot('toast-viewport')!)).toEqual(classesOf(styles.toastViewportClassName))
    expect(slot('toast-viewport')!.contains(root)).toBe(true)
    expect(classes(slot('toast-content')!)).toEqual(classesOf(styles.toastContentClassName))
    const title = slot('toast-title')!
    expect(title.textContent).toBe('Saved')
    expect(classes(title)).toEqual(classesOf(styles.toastTitleClassName))
    expect(classes(title.parentElement!)).toEqual(classesOf(styles.toastTextClassName))
    const description = slot('toast-description')!
    expect(description.textContent).toBe('Your changes were saved.')
    expect(classes(description)).toEqual(classesOf(styles.toastDescriptionClassName))
  })

  it('renders the close button as a ghost icon-sm Button with a label and a hidden icon', async () => {
    await renderToaster()
    await show({ title: 'Saved' })
    const close = await mounted('toast-close')
    expect(close.tagName).toBe('BUTTON')
    expect(close.getAttribute('aria-label')).toBe('Close toast')
    expect(classes(close)).toEqual(
      classesOf(
        cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), styles.toastCloseClassName),
      ),
    )
    expect(close.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  })

  it("renders the toast's action as an outline sm Button", async () => {
    await renderToaster()
    await show({ title: 'Saved' })
    await mounted('toast')
    expect(slot('toast-action')).toBe(null)
    await show({ title: 'Deleted', actionProps: { children: 'Undo' } })
    const action = await mounted('toast-action')
    expect(action.textContent).toBe('Undo')
    expect(classes(action)).toEqual(
      classesOf(
        cn(buttonVariants({ variant: 'outline', size: 'sm' }), styles.toastActionClassName),
      ),
    )
  })

  it.each([
    { type: 'success', iconClass: null },
    { type: 'info', iconClass: null },
    { type: 'warning', iconClass: null },
    { type: 'error', iconClass: styles.toastIconErrorClassName },
    { type: 'loading', iconClass: styles.toastIconLoadingClassName },
  ])('shows the $type icon before the text', async ({ type, iconClass }) => {
    await renderToaster()
    await show({ title: 'Hi', type })
    const icon = await mounted('toast-icon')
    expect(classes(icon)).toEqual(classesOf(styles.toastIconClassName))
    expect(classes(icon.nextElementSibling!)).toEqual(classesOf(styles.toastTextClassName))
    const svg = icon.querySelector('svg')!
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.getAttribute('class')).toBe(iconClass)
  })

  it('shows no icon for a toast without a known type', async () => {
    await renderToaster()
    await show({ title: 'Hi', type: 'custom' })
    await mounted('toast-title')
    expect(slot('toast-icon')).toBe(null)
  })

  it('dismisses a toast from its close button', async () => {
    await renderToaster()
    await show({ title: 'Saved' })
    ;(await mounted('toast-close')).click()
    await vi.waitFor(async () => {
      await flush()
      expect(toasts()).toEqual([])
    })
  })

  it('Toaster uses the exported toast manager by default', async () => {
    await render(DefaultToasterHost)
    await mounted('toast-viewport')
    await show({ title: 'From anywhere' }, toast)
    expect((await mounted('toast-title')).textContent).toBe('From anywhere')
    slot('toast-close')!.click()
    await vi.waitFor(async () => {
      await flush()
      expect(toasts()).toEqual([])
    })
  })

  it('Toaster puts the content written inside it below its provider', async () => {
    manager = createToastManager()
    await render(ToasterContentHost)
    await mounted('toast-viewport')
    const count = document.querySelector('[data-testid="toast-count"]')!
    expect(count.textContent).toBe('0')
    await show({ title: 'Counted' })
    await mounted('toast')
    expect(count.textContent).toBe('1')
  })

  it('merges class last on the parts an app composes itself', async () => {
    manager = createToastManager()
    await render(ComposedHost)
    await mounted('toast-viewport')
    await show({ title: 'Saved', description: 'Done' })
    await mounted('toast-description')
    for (const [name, className] of [
      ['toast-viewport', styles.toastViewportClassName],
      ['toast', styles.toastClassName],
      ['toast-content', styles.toastContentClassName],
      ['toast-title', styles.toastTitleClassName],
      ['toast-description', styles.toastDescriptionClassName],
      [
        'toast-close',
        cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), styles.toastCloseClassName),
      ],
    ]) {
      expect(classes(slot(name)!), name).toEqual(classesOf(cn(className, 'mt-7')))
    }
  })
})
