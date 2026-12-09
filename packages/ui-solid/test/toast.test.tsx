import { createSignal, flush, For } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { fireEvent, render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { Toast } from '../src/toast'

/** Polls until `condition` holds. */
async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    flush()
  }
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

function List() {
  const manager = Toast.useToastManager()
  return (
    <For each={manager.toasts} keyed={(toast) => toast.id}>
      {(toast) => (
        <Toast.Root toast={toast()} data-testid="root">
          <Toast.Title data-testid="title" />
          <Toast.Description data-testid="description" />
          <Toast.Close data-testid="close">Close</Toast.Close>
        </Toast.Root>
      )}
    </For>
  )
}

function App(props: {
  manager: ReturnType<typeof Toast.createToastManager>
  children?: JSX.Element
}) {
  return (
    <Toast.Provider toastManager={props.manager}>
      <Toast.Viewport data-testid="viewport">
        <List />
      </Toast.Viewport>
      {props.children}
    </Toast.Provider>
  )
}

describe('Solid Toast', () => {
  it('renders an added toast labelled and described by its parts, and closes it from Close', async () => {
    const user = userEvent.setup()
    const manager = Toast.createToastManager()
    const onClose = vi.fn()
    render(() => <App manager={manager} />)
    expect(byId('viewport')!.getAttribute('role')).toBe('region')
    expect(byId('root')).toBe(null)

    manager.add({ title: 'Saved', description: 'Your file was saved', onClose })
    await until(() => byId('root') != null)
    const root = byId('root')!
    expect(root.getAttribute('role')).toBe('dialog')
    expect(byId('title')!.textContent).toBe('Saved')
    expect(byId('description')!.textContent).toBe('Your file was saved')
    expect(root.getAttribute('aria-labelledby')).toBe(byId('title')!.id)
    expect(root.getAttribute('aria-describedby')).toBe(byId('description')!.id)

    await user.click(byId('close')!)
    await until(() => byId('root') == null)
    expect(byId('root')).toBe(null)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('clears aria-labelledby when the title content becomes empty', async () => {
    const [content, setContent] = createSignal<string | null>('Title')
    render(() => (
      <Toast.Provider>
        <Toast.Viewport>
          <Toast.Root toast={{ id: 'test' }} data-testid="root">
            <Toast.Title data-testid="title">{content()}</Toast.Title>
          </Toast.Root>
        </Toast.Viewport>
      </Toast.Provider>
    ))
    flush()
    const root = byId('root')!
    expect(root.getAttribute('aria-labelledby')).toBe(byId('title')!.id)

    setContent(null)
    flush()

    expect(byId('title')).toBe(null)
    expect(root.hasAttribute('aria-labelledby')).toBe(false)
  })

  it('shows the loading state of a promise toast until it settles', async () => {
    const manager = Toast.createToastManager()
    let resolve!: (value: string) => void
    const promise = new Promise<string>((done) => {
      resolve = done
    })
    render(() => <App manager={manager} />)

    void manager.promise(promise, {
      loading: 'Loading',
      success: (value) => `Loaded ${value}`,
      error: 'Failed',
    })
    await until(() => byId('description') != null)
    expect(byId('description')!.textContent).toBe('Loading')

    resolve('data')
    await until(() => byId('description')?.textContent === 'Loaded data')
    expect(byId('description')!.textContent).toBe('Loaded data')
  })

  it.each([
    { name: 'closes the toast when focus is inside it', inside: true },
    { name: 'ignores the key when focus is outside the toast', inside: false },
  ])('Escape $name', async ({ inside }) => {
    const manager = Toast.createToastManager()
    render(() => (
      <App manager={manager}>
        <button type="button" data-testid="outside">
          Outside
        </button>
      </App>
    ))
    manager.add({ title: 'Saved' })
    await until(() => byId('root') != null)
    const root = byId('root')!

    ;(inside ? byId('close')! : byId('outside')!).focus()
    // The key is dispatched on the root, as from a portal rendered inside it in the tree.
    fireEvent.keyDown(root, { key: 'Escape' })
    flush()
    if (inside) {
      await until(() => byId('root') == null)
    } else {
      await new Promise((done) => setTimeout(done, 50))
      flush()
    }

    expect(byId('root') == null).toBe(inside)
  })

  it('keeps focus on the toast the viewport moves it to on F6', async () => {
    const user = userEvent.setup()
    const manager = Toast.createToastManager()
    render(() => (
      <>
        <button type="button" data-testid="origin">
          Origin
        </button>
        <Toast.Provider toastManager={manager}>
          <Toast.Viewport
            data-testid="viewport"
            onFocus={(event: FocusEvent) => {
              if (event.target === event.currentTarget) {
                byId('root')?.focus()
              }
            }}
          >
            <List />
          </Toast.Viewport>
        </Toast.Provider>
      </>
    ))
    manager.add({ title: 'Saved' })
    await until(() => byId('root') != null)
    byId('origin')!.focus()

    await user.keyboard('{F6}')
    flush()

    expect(document.activeElement).toBe(byId('root'))
    expect(byId('viewport')!.querySelectorAll('[data-base-ui-focus-guard]').length).toBe(2)
  })

  it('places a portal into the element it renders in after that element’s other content', async () => {
    // Upstream's portal node is added after its first effect, so it follows what the tree
    // rendered into the same element.
    const host = document.createElement('div')
    document.body.append(host)
    const manager = Toast.createToastManager()
    const { unmount } = render(
      () => (
        <Toast.Provider toastManager={manager}>
          <button type="button" data-testid="add">
            Add
          </button>
          <Toast.Portal container={host}>
            <Toast.Viewport data-testid="viewport">
              <List />
            </Toast.Viewport>
          </Toast.Portal>
        </Toast.Provider>
      ),
      { container: host },
    )
    await until(() => byId('viewport') != null)
    flush()
    const portalNode = byId('viewport')!.closest('[data-base-ui-portal]')!
    expect(portalNode.parentElement).toBe(host)
    expect(
      byId('add')!.compareDocumentPosition(portalNode) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(Array.from(host.children).at(-1)).toBe(portalNode)

    manager.add({ title: 'Saved' })
    await until(() => byId('root') != null)
    expect(byId('root')!.textContent).toContain('Saved')
    unmount()
    expect(host.querySelector('[data-base-ui-portal]')).toBe(null)
    host.remove()
  })
})
