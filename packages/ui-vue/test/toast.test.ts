import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick } from 'vue'
import { configure, screen, waitFor } from '@testing-library/dom'
import '@testing-library/jest-dom/vitest'
import { Toast, createToastManager } from '../src/toast'

configure({ asyncUtilTimeout: 4000 })

const cleanups: Array<() => void> = []
afterEach(() => {
  while (cleanups.length) {
    cleanups.pop()!()
  }
  vi.useRealTimers()
})

function mount(render: () => any) {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ render })
  app.mount(host)
  cleanups.push(() => {
    app.unmount()
    host.remove()
  })
  return host
}

const flush = async () => {
  await nextTick()
  await nextTick()
}

const List = defineComponent({
  setup() {
    const manager = Toast.useToastManager()
    return () =>
      manager.toasts.map((toast) =>
        h(Toast.Root, { key: toast.id, toast, 'data-testid': 'root' }, () => [
          h(Toast.Title, { 'data-testid': 'title' }),
          h(Toast.Description, { 'data-testid': 'description' }),
          h(Toast.Close, { 'data-testid': 'close' }),
        ]),
      )
  },
})

describe('Vue Toast', () => {
  it('renders a toast of the manager in the viewport, labelled by its title and description', async () => {
    const manager = createToastManager()
    mount(() =>
      h(Toast.Provider, { toastManager: manager }, () => h(Toast.Viewport, null, () => h(List))),
    )

    manager.add({ id: 'one', title: 'Saved', description: 'All changes', timeout: 0 })
    await waitFor(() => expect(screen.getByTestId('root')).toBeInTheDocument())

    const root = screen.getByTestId('root')
    expect(screen.getByRole('region', { name: 'Notifications' })).toContainElement(root)
    expect(root).toHaveAttribute('role', 'dialog')
    expect(screen.getByTestId('title')).toHaveTextContent('Saved')
    await waitFor(() =>
      expect(root).toHaveAttribute('aria-labelledby', screen.getByTestId('title').id),
    )
    expect(root).toHaveAttribute('aria-describedby', screen.getByTestId('description').id)
  })

  it('falls back to the toast content when a title, description or action slot renders nothing', async () => {
    const manager = createToastManager()
    const Empty = defineComponent({
      setup() {
        const m = Toast.useToastManager()
        return () =>
          m.toasts.map((toast) =>
            h(Toast.Root, { key: toast.id, toast, 'data-testid': 'root' }, () => [
              h(Toast.Title, { 'data-testid': 'title' }, () => []),
              h(Toast.Description, { 'data-testid': 'description' }, () => [null]),
              h(Toast.Action, { 'data-testid': 'action' }, () => []),
            ]),
          )
      },
    })
    mount(() =>
      h(Toast.Provider, { toastManager: manager }, () => h(Toast.Viewport, null, () => h(Empty))),
    )
    manager.add({
      id: 'one',
      title: 'Saved',
      description: 'All changes',
      actionProps: { children: 'Undo' },
      timeout: 0,
    })
    await waitFor(() => expect(screen.getByTestId('title')).toHaveTextContent('Saved'))
    expect(screen.getByTestId('description')).toHaveTextContent('All changes')
    expect(screen.getByTestId('action')).toHaveTextContent('Undo')
  })

  it('reads live state when an add and a close arrive in one task', async () => {
    const manager = createToastManager()
    mount(() =>
      h(Toast.Provider, { toastManager: manager }, () => h(Toast.Viewport, null, () => h(List))),
    )

    // No awaiting in between: the close must find the toast the add created.
    manager.add({ id: 'one', title: 'One', timeout: 0 })
    manager.close('one')
    await flush()

    await waitFor(() => expect(screen.queryByTestId('root')).toBeNull())
  })

  it('does not render the title or description part when there is nothing to show', async () => {
    const manager = createToastManager()
    mount(() =>
      h(Toast.Provider, { toastManager: manager }, () => h(Toast.Viewport, null, () => h(List))),
    )

    manager.add({ id: 'one', timeout: 0 })
    await waitFor(() => expect(screen.getByTestId('root')).toBeInTheDocument())

    expect(screen.queryByTestId('title')).toBeNull()
    expect(screen.queryByTestId('description')).toBeNull()
    expect(screen.getByTestId('root')).not.toHaveAttribute('aria-labelledby')
  })

  it('marks toasts beyond the limit as limited and inert', async () => {
    const manager = createToastManager()
    mount(() =>
      h(Toast.Provider, { toastManager: manager, limit: 1 }, () =>
        h(Toast.Viewport, null, () => h(List)),
      ),
    )

    manager.add({ id: 'one', title: 'One', timeout: 0 })
    manager.add({ id: 'two', title: 'Two', timeout: 0 })
    await waitFor(() => expect(screen.getAllByTestId('root')).toHaveLength(2))

    const limited = screen
      .getAllByTestId('root')
      .filter((root) => root.hasAttribute('data-limited'))
    expect(limited).toHaveLength(1)
    expect(limited[0]).toHaveAttribute('inert')
  })

  it('dismisses a toast after its timeout and calls onClose', async () => {
    const manager = createToastManager()
    const onClose = vi.fn()
    mount(() =>
      h(Toast.Provider, { toastManager: manager }, () => h(Toast.Viewport, null, () => h(List))),
    )

    manager.add({ id: 'one', title: 'One', timeout: 50, onClose })
    await waitFor(() => expect(screen.getByTestId('root')).toBeInTheDocument())
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.queryByTestId('root')).toBeNull())
  })

  it('throws a descriptive error when the manager is read outside a provider', () => {
    const Probe = defineComponent({
      setup() {
        Toast.useToastManager()
        return () => null
      },
    })
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      expect(() => mount(() => h(Probe))).toThrow(
        'Base UI: useToastManager must be used within <Toast.Provider>.',
      )
    } finally {
      errorSpy.mockRestore()
      warnSpy.mockRestore()
    }
  })
})
