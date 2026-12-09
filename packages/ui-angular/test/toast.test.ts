import { Component } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'
import { Toast, createToastManager, injectToastManager } from '../src/toast'
import { fireEvent, isJSDOM, render, screen, waitFor } from './helpers'

const LIST = `
  <div hamurToastViewport data-testid="viewport">
    @for (toast of manager.toasts(); track toast.id) {
      <div hamurToastRoot [toast]="toast" data-testid="root">
        <div hamurToastContent data-testid="content">
          <h2 hamurToastTitle data-testid="title"></h2>
          <p hamurToastDescription data-testid="description"></p>
          <button hamurToastClose data-testid="close">x</button>
          <button hamurToastAction data-testid="action"></button>
        </div>
      </div>
    }
  </div>
`

function setup(options: { timeout?: number; limit?: number } = {}) {
  const calls = { onClose: vi.fn(), onRemove: vi.fn() }
  let manager: ReturnType<typeof injectToastManager> | undefined
  @Component({ selector: 'app-list', imports: [Toast], template: LIST })
  class List {
    manager = injectToastManager()
    constructor() {
      manager = this.manager
    }
  }
  @Component({
    imports: [Toast, List],
    template: `
      <ng-container hamurToastProvider [timeout]="timeout" [limit]="limit">
        <app-list />
      </ng-container>
    `,
  })
  class Host {
    timeout = options.timeout ?? 5000
    limit = options.limit ?? 3
  }
  return { Host, calls, manager: () => manager! }
}

describe('Toast smoke', () => {
  it('shows a toast with its title, description, action and ARIA, and closes it', async () => {
    const { Host, calls, manager } = setup({ timeout: 0 })
    await render(Host)
    expect(screen.queryByTestId('root')).toBe(null)

    manager().add({
      title: 'Saved',
      description: 'All done',
      actionProps: { children: 'Undo', id: 'undo' },
      onClose: calls.onClose,
      onRemove: calls.onRemove,
    })
    await waitFor(() => expect(screen.getByTestId('root')).toBeInTheDocument())
    const root = screen.getByTestId('root')
    expect(root).toHaveAttribute('role', 'dialog')
    expect(root).toHaveAttribute('aria-modal', 'false')
    expect(root).toHaveAttribute('tabindex', '0')
    const title = screen.getByTestId('title')
    const description = screen.getByTestId('description')
    expect(title.textContent).toBe('Saved')
    expect(description.textContent).toBe('All done')
    expect(root).toHaveAttribute('aria-labelledby', title.id)
    expect(root).toHaveAttribute('aria-describedby', description.id)
    expect(screen.getByTestId('action').textContent).toBe('Undo')
    expect(screen.getByTestId('action').id).toBe('undo')
    expect(screen.getByTestId('viewport')).toHaveAttribute('role', 'region')
    expect(screen.getByTestId('viewport')).toHaveAttribute('aria-label', 'Notifications')
    // The close button is hidden from assistive technology until the viewport is expanded.
    expect(screen.getByTestId('close')).toHaveAttribute('aria-hidden', 'true')

    await fireEvent.click(screen.getByTestId('close'))
    await waitFor(() => expect(screen.queryByTestId('root')).toBe(null))
    expect(calls.onClose).toHaveBeenCalledTimes(1)
    expect(calls.onRemove).toHaveBeenCalledTimes(1)
  })

  it('leaves out a title, a description and an action that have no content', async () => {
    const { Host, manager } = setup({ timeout: 0 })
    await render(Host)
    manager().add({ title: 'Only a title' })
    await waitFor(() => expect(screen.getByTestId('root')).toBeInTheDocument())
    expect(screen.getByTestId('title').textContent).toBe('Only a title')
    expect(screen.queryByTestId('description')).toBe(null)
    expect(screen.queryByTestId('action')).toBe(null)
    expect(screen.getByTestId('root')).not.toHaveAttribute('aria-describedby')
  })

  it('dismisses after the timeout', async () => {
    const { Host, manager } = setup({ timeout: 50 })
    await render(Host)
    manager().add({ title: 'Soon gone' })
    await waitFor(() => expect(screen.getByTestId('root')).toBeInTheDocument())
    await waitFor(() => expect(screen.queryByTestId('root')).toBe(null))
  })

  it('pauses the timer while the viewport is hovered and resumes it after', async () => {
    const { Host, manager } = setup({ timeout: 80 })
    await render(Host)
    manager().add({ title: 'Hover me' })
    await waitFor(() => expect(screen.getByTestId('root')).toBeInTheDocument())
    const viewport = screen.getByTestId('viewport')
    await fireEvent.mouseOver(viewport)
    expect(viewport).toHaveAttribute('data-expanded')
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(screen.queryByTestId('root')).not.toBe(null)
    await fireEvent.mouseOut(viewport)
    expect(viewport).not.toHaveAttribute('data-expanded')
    await waitFor(() => expect(screen.queryByTestId('root')).toBe(null))
  })

  it('marks toasts over the limit as limited', async () => {
    const { Host, manager } = setup({ timeout: 0, limit: 1 })
    await render(Host)
    manager().add({ id: 'first', title: 'First' })
    manager().add({ id: 'second', title: 'Second' })
    await waitFor(() => expect(screen.getAllByTestId('root').length).toBe(2))
    const [newest, oldest] = screen.getAllByTestId('root')
    expect(newest).not.toHaveAttribute('data-limited')
    expect(oldest).toHaveAttribute('data-limited')
    expect(oldest).toHaveAttribute('inert')
  })

  it('shows the loading toast of a promise first, then the result', async () => {
    const { Host, manager } = setup({ timeout: 0 })
    await render(Host)
    let resolve!: (value: string) => void
    const promise = new Promise<string>((done) => {
      resolve = done
    })
    void manager().promise(promise, {
      loading: 'Loading',
      success: (value) => `Got ${value}`,
      error: 'Failed',
    })
    await waitFor(() => expect(screen.getByTestId('description').textContent).toBe('Loading'))
    expect(screen.getByTestId('root')).toHaveAttribute('data-type', 'loading')
    resolve('it')
    await waitFor(() => expect(screen.getByTestId('description').textContent).toBe('Got it'))
    expect(screen.getByTestId('root')).toHaveAttribute('data-type', 'success')
  })

  it('takes toasts from a manager created outside components', async () => {
    const toastManager = createToastManager()
    @Component({
      selector: 'app-outside-list',
      imports: [Toast],
      template: LIST,
    })
    class List {
      manager = injectToastManager()
    }
    @Component({
      imports: [Toast, List],
      template: `<ng-container hamurToastProvider [toastManager]="toastManager" [timeout]="0"
        ><app-outside-list
      /></ng-container>`,
    })
    class Host {
      toastManager = toastManager
    }
    await render(Host)
    toastManager.add({ title: 'From outside' })
    await waitFor(() => expect(screen.getByTestId('title').textContent).toBe('From outside'))
    toastManager.close()
    await waitFor(() => expect(screen.queryByTestId('root')).toBe(null))
  })

  it('handles two adds and a close in one task', async () => {
    const { Host, calls, manager } = setup({ timeout: 0 })
    await render(Host)
    const api = manager()
    const first = api.add({ id: 'a', title: 'A', onClose: calls.onClose })
    api.add({ id: 'b', title: 'B' })
    api.close(first)
    api.close(first)
    await waitFor(() => expect(screen.getAllByTestId('root').length).toBe(1))
    expect(screen.getByTestId('title').textContent).toBe('B')
    // The second close of the same toast does nothing: it is already closing.
    expect(calls.onClose).toHaveBeenCalledTimes(1)
  })

  it('throws a descriptive error when the manager is injected outside the provider', async () => {
    @Component({ template: '' })
    class Host {
      manager = injectToastManager()
    }
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      await expect(render(Host)).rejects.toThrow(
        'Base UI: injectToastManager must be used within <Toast.Provider>.',
      )
    } finally {
      errorSpy.mockRestore()
    }
  })

  it.skipIf(isJSDOM)('positions an anchored toast against its anchor, a button', async () => {
    @Component({
      selector: 'app-anchored',
      imports: [Toast],
      template: `
        <button
          data-testid="anchor"
          style="position: absolute; top: 200px; left: 100px; width: 80px; height: 20px"
          #anchor
          (click)="
            manager.add({
              id: 'a',
              title: 't',
              positionerProps: { anchor: anchor, side: 'bottom', sideOffset: 8 },
            })
          "
        >
          anchor
        </button>
        @for (toast of manager.toasts(); track toast.id) {
          <ng-template hamurToastPortal>
            <div hamurToastPositioner [toast]="toast" data-testid="positioner">
              <div hamurToastRoot [toast]="toast">
                <div hamurToastArrow data-testid="arrow"></div>
              </div>
            </div>
          </ng-template>
        }
      `,
    })
    class Inner {
      manager = injectToastManager()
    }
    @Component({
      imports: [Toast, Inner],
      template: `<ng-container hamurToastProvider><app-anchored /></ng-container>`,
    })
    class Host {}
    const { user } = await render(Host)
    const anchor = screen.getByTestId('anchor')
    await user.click(anchor)
    const positioner = screen.getByTestId('positioner')
    await waitFor(() => expect(positioner).toHaveAttribute('data-side', 'bottom'))
    const anchorRect = anchor.getBoundingClientRect()
    await waitFor(() => {
      expect(positioner.getBoundingClientRect().top).toBeCloseTo(anchorRect.bottom + 8, 0)
    })
    expect(screen.getByTestId('arrow')).toHaveAttribute('data-side', 'bottom')
  })

  it.skipIf(isJSDOM)(
    'moves focus to the next toast when the closed toast adds one in onClose',
    async () => {
      const { Host, manager } = setup({ timeout: 0 })
      const { flush } = await render(Host)
      const api = manager()
      api.add({ id: 'oldest', title: 'oldest' })
      api.add({
        id: 'middle',
        title: 'middle',
        onClose: () => api.add({ id: 'added', title: 'added' }),
      })
      api.add({ id: 'newest', title: 'newest' })
      await flush()
      const [, middle, oldest] = screen.getAllByTestId('root')
      const { userEvent } = await import('vitest/browser')
      await userEvent.keyboard('{F6}')
      middle.focus()
      await flush()
      expect(middle).toHaveFocus()
      await userEvent.keyboard('{Escape}')
      await waitFor(() => expect(middle).not.toBeInTheDocument())
      expect(screen.getAllByTestId('root').length).toBe(3)
      expect(oldest).toHaveFocus()
    },
  )

  it.skipIf(isJSDOM)(
    'dismisses a toast that is swiped down, with pointer events in one task',
    async () => {
      const { Host, manager } = setup({ timeout: 0 })
      await render(Host)
      manager().add({ title: 'Swipe me' })
      await waitFor(() => expect(screen.getByTestId('root')).toBeInTheDocument())
      const root = screen.getByTestId('root')
      const fire = (type: string, y: number) =>
        root.dispatchEvent(
          new PointerEvent(type, {
            clientX: 100,
            clientY: y,
            button: 0,
            pointerId: 1,
            bubbles: true,
            cancelable: true,
          }),
        )
      fire('pointerdown', 100)
      fire('pointermove', 101)
      fire('pointermove', 160)
      expect(root).not.toHaveAttribute('data-swipe-direction', 'right')
      fire('pointerup', 160)
      await waitFor(() => expect(screen.queryByTestId('root')).toBe(null))
    },
  )
})
