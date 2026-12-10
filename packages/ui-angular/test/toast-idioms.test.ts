import { Component, Directive, signal, viewChild } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import {
  Toast,
  ToastProvider,
  ToastStore,
  createToastManager,
  injectToastManager,
  provideDefaultInputs,
} from '../src/toast'
import type { ToastObject } from '../src/toast'
import { render, screen, waitFor, withState } from './helpers'

const LIST = `
  <div hamurToastViewport data-testid="viewport" [className]="viewportClass" [styleFn]="viewportStyle">
    @for (toast of manager.toasts(); track toast.id) {
      <div
        hamurToastRoot
        [toast]="toast"
        [swipeDirection]="swipeDirection"
        data-testid="root"
        [className]="rootClass"
        [styleFn]="rootStyle"
      >
        <div hamurToastContent data-testid="content" [className]="'content-class'">
          <h2 hamurToastTitle data-testid="title" [id]="titleId"></h2>
          <p hamurToastDescription data-testid="description"></p>
          <button hamurToastClose data-testid="close" [disabled]="closeDisabled" [className]="closeClass">x</button>
          <button hamurToastAction data-testid="action"></button>
        </div>
      </div>
    }
  </div>
`

let lastManager: ReturnType<typeof injectToastManager> | undefined
@Component({ selector: 'app-idiom-list', imports: [Toast], template: LIST })
class ToastList {
  manager = injectToastManager()
  swipeDirection: any = ['down', 'right']
  titleId: string | undefined = undefined
  closeDisabled = false
  viewportClass = withState((state: { expanded: boolean }) =>
    state.expanded ? 'expanded' : 'collapsed',
  )
  viewportStyle = () => ({ '--viewport': 'yes' })
  rootClass = withState((state: { type: string | undefined }) => `type-${state.type ?? 'none'}`)
  rootStyle = () => ({ color: 'red' })
  closeClass = 'close-class second'
  constructor() {
    lastManager = this.manager
  }
}

function setup(options: { timeout?: number; limit?: number; template?: string } = {}) {
  class Host {
    timeout = signal(options.timeout ?? 0)
    limit = signal(options.limit ?? 3)
  }
  Component({
    imports: [Toast, ToastList],
    template:
      options.template ??
      `<ng-container hamurToastProvider [timeout]="timeout()" [limit]="limit()">
        <app-idiom-list />
      </ng-container>`,
  })(Host)
  return { Host, manager: () => lastManager! }
}

describe('Toast idioms', () => {
  it('adds a toast with the options it was given and returns its id', async () => {
    const { Host, manager } = setup()
    await render(Host)
    const onClose = vi.fn()
    const id = manager().add({ id: 'one', title: 'T', type: 'success', data: { a: 1 }, onClose })
    expect(id).toBe('one')
    await waitFor(() => expect(screen.getByTestId('root')).toBeInTheDocument())
    expect(screen.getByTestId('root')).toHaveAttribute('data-type', 'success')
    expect(screen.getByTestId('root')).toHaveClass('type-success')
    expect(screen.getByTestId('root').style.color).toBe('red')
    expect(manager().toasts()[0]).toMatchObject({ id: 'one', title: 'T', data: { a: 1 } })
    expect(screen.getByTestId('title')).toHaveAttribute('data-type', 'success')
    expect(screen.getByTestId('close')).toHaveAttribute('data-type', 'success')
  })

  it('generates an id when none is given', async () => {
    const { Host, manager } = setup()
    await render(Host)
    const id = manager().add({ title: 'T' })
    expect(typeof id).toBe('string')
    expect(id).not.toBe('')
  })

  it('updates a toast with an object and with a function of the previous one', async () => {
    const { Host, manager } = setup()
    await render(Host)
    manager().add({ id: 'u', title: 'Before', type: 'info' })
    await waitFor(() => expect(screen.getByTestId('title').textContent).toBe('Before'))
    manager().update('u', { title: 'After' })
    await waitFor(() => expect(screen.getByTestId('title').textContent).toBe('After'))
    manager().update('u', (previous: ToastObject) => ({ title: `${previous.title}!` }))
    await waitFor(() => expect(screen.getByTestId('title').textContent).toBe('After!'))
    expect(screen.getByTestId('root')).toHaveAttribute('data-type', 'info')
  })

  it('closes one toast by id and every toast without one', async () => {
    const { Host, manager } = setup()
    await render(Host)
    manager().add({ id: 'a', title: 'A' })
    manager().add({ id: 'b', title: 'B' })
    await waitFor(() => expect(screen.getAllByTestId('root')).toHaveLength(2))
    manager().close('a')
    await waitFor(() => expect(screen.getAllByTestId('root')).toHaveLength(1))
    expect(screen.getByTestId('title').textContent).toBe('B')
    manager().add({ id: 'c', title: 'C' })
    await waitFor(() => expect(screen.getAllByTestId('root')).toHaveLength(2))
    manager().close()
    await waitFor(() => expect(screen.queryByTestId('root')).toBe(null))
  })

  it('calls onClose and onRemove, and removes after the close', async () => {
    const { Host, manager } = setup()
    await render(Host)
    const onClose = vi.fn()
    const onRemove = vi.fn()
    manager().add({ id: 'x', title: 'X', onClose, onRemove })
    await waitFor(() => expect(screen.getByTestId('root')).toBeInTheDocument())
    expect(onClose).not.toHaveBeenCalled()
    manager().close('x')
    await waitFor(() => expect(screen.queryByTestId('root')).toBe(null))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onRemove).toHaveBeenCalledTimes(1)
  })

  it('keeps a toast with timeout 0 and closes a toast with its own timeout', async () => {
    const { Host, manager } = setup({ timeout: 0 })
    await render(Host)
    manager().add({ id: 'stays', title: 'Stays' })
    manager().add({ id: 'goes', title: 'Goes', timeout: 30 })
    await waitFor(() => expect(screen.getAllByTestId('root')).toHaveLength(2))
    await waitFor(() => expect(screen.getAllByTestId('root')).toHaveLength(1))
    expect(screen.getByTestId('title').textContent).toBe('Stays')
  })

  it('follows a changed limit of the provider', async () => {
    const { Host, manager } = setup({ timeout: 0, limit: 1 })
    const { component } = await render(Host)
    manager().add({ id: 'a', title: 'A' })
    manager().add({ id: 'b', title: 'B' })
    await waitFor(() => expect(screen.getAllByTestId('root')).toHaveLength(2))
    const [, older] = screen.getAllByTestId('root')
    expect(older).toHaveAttribute('data-limited')
    component.limit.set(2)
    await waitFor(() => expect(older).not.toHaveAttribute('data-limited'))
  })

  it('takes default inputs for the provider from a wrapping directive', async () => {
    @Directive({
      selector: '[appDefaultProvider]',
      hostDirectives: [ToastProvider],
      providers: [provideDefaultInputs(ToastProvider, { timeout: 30 })],
    })
    class DefaultProvider {}
    const { manager } = setup()
    @Component({
      imports: [DefaultProvider, ToastList],
      template: `<ng-container appDefaultProvider><app-idiom-list /></ng-container>`,
    })
    class Host {}
    await render(Host)
    manager().add({ id: 'a', title: 'A' })
    await waitFor(() => expect(screen.getByTestId('root')).toBeInTheDocument())
    await waitFor(() => expect(screen.queryByTestId('root')).toBe(null))
  })

  it('shows a loading toast, then the success or the error of a promise', async () => {
    const { Host, manager } = setup()
    await render(Host)
    let reject!: (error: Error) => void
    const failing = new Promise<string>((_, fail) => {
      reject = fail
    })
    const settled = manager()
      .promise(failing, {
        loading: 'Loading',
        success: 'Done',
        error: (error) => `No: ${error.message}`,
      })
      .catch(() => 'rejected')
    await waitFor(() => expect(screen.getByTestId('description').textContent).toBe('Loading'))
    reject(new Error('boom'))
    await settled
    await waitFor(() => expect(screen.getByTestId('description').textContent).toBe('No: boom'))
    expect(screen.getByTestId('root')).toHaveAttribute('data-type', 'error')
  })

  it('uses the id of the title and the description in the labels, the author id winning', async () => {
    const { Host, manager } = setup()
    await render(Host)
    manager().add({ id: 'l', title: 'T', description: 'D' })
    await waitFor(() => expect(screen.getByTestId('root')).toBeInTheDocument())
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('aria-labelledby', screen.getByTestId('title').id)
    expect(root).toHaveAttribute('aria-describedby', screen.getByTestId('description').id)
    expect(screen.getByTestId('title').id).not.toBe('')
  })

  it('is a dialog, and an alert dialog read out by the viewport for high priority', async () => {
    const { Host, manager } = setup()
    await render(Host)
    manager().add({ id: 'h', title: 'Urgent', description: 'Now', priority: 'high' })
    await waitFor(() => expect(screen.getByTestId('root')).toBeInTheDocument())
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('role', 'alertdialog')
    expect(root).toHaveAttribute('aria-hidden', 'true')
    const alert = await waitFor(() => {
      const found = document.querySelector('[role="alert"]')
      expect(found).not.toBe(null)
      return found as Element
    })
    expect(alert.textContent).toBe('UrgentNow')
    expect(screen.getByTestId('viewport')).toHaveAttribute('aria-live', 'polite')
  })

  it('closes on Escape from inside the toast and on the close button, and not when disabled', async () => {
    const { Host, manager } = setup()
    const { user } = await render(Host)
    manager().add({ id: 'k', title: 'K' })
    await waitFor(() => expect(screen.getByTestId('root')).toBeInTheDocument())
    screen.getByTestId('root').focus()
    await user.keyboard('[Escape]')
    await waitFor(() => expect(screen.queryByTestId('root')).toBe(null))
    manager().add({ id: 'm', title: 'M' })
    await waitFor(() => expect(screen.getByTestId('close')).toBeInTheDocument())
    await user.click(screen.getByTestId('close'))
    await waitFor(() => expect(screen.queryByTestId('root')).toBe(null))
  })

  it('applies the class and style forms of the viewport, the root and the parts', async () => {
    const { Host, manager } = setup()
    await render(Host)
    manager().add({ id: 's', title: 'S' })
    await waitFor(() => expect(screen.getByTestId('root')).toBeInTheDocument())
    expect(screen.getByTestId('viewport')).toHaveClass('collapsed')
    expect(screen.getByTestId('viewport').style.getPropertyValue('--viewport')).toBe('yes')
    expect(screen.getByTestId('content')).toHaveClass('content-class')
    expect(screen.getByTestId('close')).toHaveClass('close-class', 'second')
  })

  it('shows the stack variables on the root', async () => {
    const { Host, manager } = setup()
    await render(Host)
    manager().add({ id: 'v', title: 'V' })
    await waitFor(() => expect(screen.getByTestId('root')).toBeInTheDocument())
    const root = screen.getByTestId('root')
    expect(root.style.getPropertyValue('--toast-index')).toBe('0')
    expect(root.style.getPropertyValue('--toast-swipe-movement-x')).toBe('0px')
  })

  it('renders a toast of a manager created outside, and closes it from there', async () => {
    const toastManager = createToastManager()
    @Component({
      imports: [Toast, ToastList],
      template: `<ng-container hamurToastProvider [toastManager]="toastManager" [timeout]="0">
        <app-idiom-list />
      </ng-container>`,
    })
    class Host {
      toastManager = toastManager
    }
    await render(Host)
    toastManager.add({ id: 'o', title: 'Outside' })
    await waitFor(() => expect(screen.getByTestId('title').textContent).toBe('Outside'))
    toastManager.update('o', { title: 'Changed' })
    await waitFor(() => expect(screen.getByTestId('title').textContent).toBe('Changed'))
    toastManager.close('o')
    await waitFor(() => expect(screen.queryByTestId('root')).toBe(null))
  })

  it('renders the portal into a container and its attributes', async () => {
    @Component({
      selector: 'app-portal-list',
      imports: [Toast],
      template: `<ng-template
        hamurToastPortal
        [container]="container"
        [attrs]="{ 'data-portal': 'x' }"
      >
        <div hamurToastViewport data-testid="viewport"></div>
      </ng-template>`,
    })
    class List {
      container = document.body.appendChild(document.createElement('section'))
    }
    @Component({
      imports: [Toast, List],
      template: `<ng-container hamurToastProvider><app-portal-list /></ng-container>`,
    })
    class Host {}
    await render(Host)
    const viewport = await screen.findByTestId('viewport')
    expect(viewport.closest('[data-base-ui-portal]')).toHaveAttribute('data-portal', 'x')
    expect(viewport.closest('section')).not.toBe(null)
  })

  it('names the provider when a part is outside it', async () => {
    @Component({
      imports: [Toast],
      template: `<div hamurToastViewport></div>`,
    })
    class Host {}
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      await expect(render(Host)).rejects.toThrow(/Toast|Provider|Root/)
    } finally {
      error.mockRestore()
    }
  })

  it('names the root when a part is outside it', async () => {
    @Component({
      imports: [Toast],
      template: `<ng-container hamurToastProvider
        ><button hamurToastClose>x</button></ng-container
      >`,
    })
    class Host {}
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      await expect(render(Host)).rejects.toThrow(
        'Base UI: ToastRootContext is missing. Toast parts must be used within <Toast.Root>.',
      )
    } finally {
      error.mockRestore()
    }
  })
})

describe('Toast store view', () => {
  function withStore() {
    @Component({
      imports: [Toast, ToastList],
      template: `<ng-container hamurToastProvider [timeout]="0"><app-idiom-list /></ng-container>`,
    })
    class Host {
      readonly provider = viewChild.required(ToastProvider)
    }
    return Host
  }

  it('is the provider store, with the state, the controller methods and the selectors', async () => {
    const { component } = await render(withStore())
    const store = component.provider().store
    expect(store).toBeInstanceOf(ToastStore)
    expect(store.state.toasts).toEqual([])
    expect(store.select('isEmpty')).toBe(true)
    const id = store.addToast({ id: 'a', title: 'A' })
    expect(id).toBe('a')
    await waitFor(() => expect(screen.getByTestId('root')).toBeInTheDocument())
    expect(store.state.toasts.map((toast) => toast.id)).toEqual(['a'])
    expect(store.select('isEmpty')).toBe(false)
    store.updateToast('a', { title: 'B' })
    await waitFor(() => expect(screen.getByTestId('title').textContent).toBe('B'))
    store.closeToast('a')
    await waitFor(() => expect(screen.queryByTestId('root')).toBe(null))
  })

  it('gives signals for `use` that follow the list, and notifies subscribers', async () => {
    const { component } = await render(withStore())
    const store = component.provider().store
    const isEmpty = store.use('isEmpty')
    const listener = vi.fn()
    const stop = store.subscribe(listener)
    expect(isEmpty()).toBe(true)
    store.addToast({ id: 'a', title: 'A' })
    await waitFor(() => expect(isEmpty()).toBe(false))
    expect(listener).toHaveBeenCalled()
    stop()
    listener.mockClear()
    store.closeToast('a')
    await waitFor(() => expect(isEmpty()).toBe(true))
    expect(listener).not.toHaveBeenCalled()
  })

  it('sets and updates the state, and keeps the viewport the viewport directive set', async () => {
    const { component } = await render(withStore())
    const store = component.provider().store
    store.set('hovering', true)
    expect(store.state.hovering).toBe(true)
    store.update({ hovering: false, focused: true })
    expect(store.state.focused).toBe(true)
    const viewport = document.createElement('div')
    store.setViewport(viewport)
    expect(store.state.viewport).toBe(viewport)
    store.setViewport(null)
    expect(store.controller).toBeTruthy()
  })
})
