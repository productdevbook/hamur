import { describe, expect, it, onTestFinished } from 'vitest'
import { Toast } from '@base-ui/react/toast'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import { createRenderer, isJSDOM, resetBrowserPointer, wait } from '#test-utils'

/**
 * The auto-dismiss timers under the pointer, across the exit of the last toast: a real pointer only.
 * Written once in the neutral form.
 */

const byTestId = (id: string) => screen.getByTestId(id)

function List() {
  return Toast.useToastManager().toasts.map((toast: any) => (
    <Toast.Root
      key={toast.id}
      toast={toast}
      data-testid={toast.title}
      style={{ width: 200, height: 60, transition: 'opacity 1000ms' }}
    >
      <Toast.Title data-testid={`title-${toast.title}`} />
      <Toast.Close data-testid={`close-${toast.title}`}>Close</Toast.Close>
    </Toast.Root>
  ))
}

function Scene(props: { manager: ReturnType<typeof Toast.createToastManager> }) {
  return (
    <Toast.Provider toastManager={props.manager} timeout={1500}>
      <style>{'[data-ending-style] { opacity: 0 }'}</style>
      <Toast.Viewport
        data-testid="viewport"
        style={{ position: 'fixed', top: 0, left: 0, width: 200 }}
      >
        <List />
      </Toast.Viewport>
    </Toast.Provider>
  )
}

const add = (manager: ReturnType<typeof Toast.createToastManager>, title: string) =>
  act(async () => {
    manager.add({ title })
  })

describe('Toast removal', () => {
  const { render } = createRenderer()

  it('keeps focus on a toast when another toast closes', async () => {
    const manager = Toast.createToastManager()
    await render(<Scene manager={manager} />)
    await add(manager, 'oldest')
    await act(async () => {
      manager.add({ id: 'middle', title: 'middle' })
    })
    await add(manager, 'newest')
    const button = byTestId('close-newest')
    await act(async () => button.focus())
    expect(button).toHaveFocus()
    await act(async () => manager.close('middle'))
    expect(button).toHaveFocus()
  })

  it('keeps a toast added by onRemove', async () => {
    const manager = Toast.createToastManager()
    await render(<Scene manager={manager} />)
    await act(async () => {
      manager.add({
        id: 'first',
        title: 'first',
        onRemove: () => manager.add({ title: 'second', timeout: 0 }),
      })
    })
    expect(byTestId('first')).toBeInTheDocument()
    await act(async () => manager.close('first'))
    await waitFor(() => expect(byTestId('second')).toBeInTheDocument())
    expect(screen.queryByTestId('first')).toBe(null)
  })
})

describe.skipIf(isJSDOM)('Toast hover', () => {
  const { render } = createRenderer()

  it('keeps a hovered toast open after the pointer moved while the last toast left', async () => {
    const { userEvent } = await import('vitest/browser')
    const disabled = globalThis.BASE_UI_ANIMATIONS_DISABLED
    globalThis.BASE_UI_ANIMATIONS_DISABLED = false
    onTestFinished(async () => {
      globalThis.BASE_UI_ANIMATIONS_DISABLED = disabled
      await resetBrowserPointer()
    })
    const manager = Toast.createToastManager()
    await render(<Scene manager={manager} />)
    await add(manager, 'first')
    await act(async () => {
      await userEvent.click(byTestId('close-first'))
    })
    await act(async () => {
      await userEvent.hover(byTestId('title-first'), { force: true })
    })
    expect(screen.queryByTestId('first')).not.toBe(null)
    await waitFor(() => expect(screen.queryByTestId('first')).toBe(null), { timeout: 5000 })

    await add(manager, 'second')
    await act(async () => {
      await userEvent.hover(byTestId('title-second'))
    })
    expect(byTestId('viewport')).toHaveAttribute('data-expanded')
    await act(async () => {
      await wait(3000)
    })
    expect(screen.queryByTestId('second')).not.toBe(null)
  }, 20000)
})
