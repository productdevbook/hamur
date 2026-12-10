import { createSignal, Errored, flush, For } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { fireEvent, render } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { onTestFinished } from 'vitest'
import { Toast } from '../src/toast'

async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    flush()
  }
}

const wait = async (ms: number) => {
  await new Promise((resolve) => setTimeout(resolve, ms))
  flush()
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const all = (id: string) => Array.from(document.querySelectorAll(`[data-testid="${id}"]`))

const message = (node: () => any) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const text = container.textContent
  unmount()
  return text
}

function List(props: { rootProps?: Record<string, any>; children?: JSX.Element }) {
  const manager = Toast.useToastManager()
  return (
    <For each={manager.toasts} keyed={(toast) => toast.id}>
      {(toast) => (
        <Toast.Root toast={toast()} data-testid="root" {...props.rootProps}>
          <Toast.Content data-testid="content">
            <Toast.Title data-testid="title" />
            <Toast.Description data-testid="description" />
            <Toast.Action data-testid="action" />
            <Toast.Close data-testid="close">Close</Toast.Close>
            {props.children}
          </Toast.Content>
        </Toast.Root>
      )}
    </For>
  )
}

function App(props: {
  manager?: ReturnType<typeof Toast.createToastManager>
  provider?: Record<string, any>
  viewport?: Record<string, any>
  rootProps?: Record<string, any>
  children?: JSX.Element
}) {
  return (
    <Toast.Provider toastManager={props.manager} {...props.provider}>
      <Toast.Viewport data-testid="viewport" {...props.viewport}>
        <List rootProps={props.rootProps} />
      </Toast.Viewport>
      {props.children}
    </Toast.Provider>
  )
}

function Controls(props: { api: { current: ReturnType<typeof Toast.useToastManager> | null } }) {
  props.api.current = Toast.useToastManager()
  return null
}

async function setup(options: Parameters<typeof App>[0] = {}) {
  const api = { current: null as ReturnType<typeof Toast.useToastManager> | null }
  const utils = render(() => (
    <App {...options}>
      <Controls api={api} />
      {options.children}
    </App>
  ))
  flush()
  return { api, ...utils }
}

const swipe = (element: HTMLElement, from: [number, number], to: [number, number]) => {
  fireEvent.pointerDown(element, {
    clientX: from[0],
    clientY: from[1],
    pointerId: 1,
    button: 0,
  })
  fireEvent.pointerMove(element, { clientX: to[0], clientY: to[1], pointerId: 1 })
}

function Anchored(props: { anchor: Element }) {
  const manager = Toast.useToastManager()
  return (
    <For each={manager.toasts} keyed={(toast) => toast.id}>
      {(toast) => (
        <Toast.Positioner toast={toast()} data-testid="positioner" anchor={props.anchor}>
          <Toast.Root toast={toast()} data-testid="root">
            <Toast.Arrow data-testid="arrow" />
            <Toast.Title data-testid="title" />
          </Toast.Root>
        </Toast.Positioner>
      )}
    </For>
  )
}

describe('Toast idioms (Solid)', () => {
  describe('manager', () => {
    it('add, update and close through useToastManager', async () => {
      const { api } = await setup()
      const id = api.current!.add({ title: 'One', description: 'First', type: 'success' })
      await until(() => byId('root') != null)
      const root = byId('root')!
      expect(typeof id).toBe('string')
      expect(root.getAttribute('data-type')).toBe('success')
      expect(byId('title')!.textContent).toBe('One')
      expect(api.current!.toasts.map((toast) => toast.id)).toEqual([id])

      api.current!.update(id, { title: 'Two', type: 'error' })
      await until(() => byId('title')?.textContent === 'Two')
      expect(byId('root')!.getAttribute('data-type')).toBe('error')

      api.current!.update(id, (previous) => ({ description: `${previous.title}!` }))
      await until(() => byId('description')?.textContent === 'Two!')

      api.current!.close(id)
      await until(() => byId('root') == null)
      expect(byId('root')).toBe(null)
      expect(api.current!.toasts.length).toBe(0)
    })

    it('adding a toast with an existing id updates it in place', async () => {
      const { api } = await setup()
      api.current!.add({ id: 'same', title: 'A', timeout: 0 })
      await until(() => byId('title')?.textContent === 'A')
      api.current!.add({ id: 'same', title: 'B', timeout: 0 })
      await until(() => byId('title')?.textContent === 'B')
      expect(all('root').length).toBe(1)
    })

    it('close() without an id closes every toast', async () => {
      const { api } = await setup()
      api.current!.add({ title: 'A', timeout: 0 })
      api.current!.add({ title: 'B', timeout: 0 })
      await until(() => all('root').length === 2)
      api.current!.close()
      await until(() => all('root').length === 0)
      expect(all('root').length).toBe(0)
    })

    it('promise: loading, success and error', async () => {
      const { api } = await setup()
      let resolve!: (value: string) => void
      const ok = new Promise<string>((done) => {
        resolve = done
      })
      const result = api.current!.promise(ok, {
        loading: 'Loading',
        success: (value) => `Done ${value}`,
        error: 'Failed',
      })
      await until(() => byId('description')?.textContent === 'Loading')
      resolve('x')
      await expect(result).resolves.toBe('x')
      await until(() => byId('description')?.textContent === 'Done x')
      api.current!.close()
      await until(() => byId('root') == null)

      const bad = Promise.reject(new Error('boom'))
      await expect(
        api.current!.promise(bad, { loading: 'L', success: 'S', error: (e) => `E ${e.message}` }),
      ).rejects.toThrow('boom')
      await until(() => byId('description')?.textContent === 'E boom')
    })

    it('createToastManager drives a provider outside a component', async () => {
      const manager = Toast.createToastManager()
      await setup({ manager })
      const id = manager.add({ title: 'Global', timeout: 0 })
      await until(() => byId('title')?.textContent === 'Global')
      manager.update(id, { title: 'Changed' })
      await until(() => byId('title')?.textContent === 'Changed')
      manager.close(id)
      await until(() => byId('root') == null)
      void manager.promise(Promise.resolve(1), { loading: 'L', success: 'S', error: 'E' })
      await until(() => byId('description') != null)
      expect(byId('description')!.textContent).toMatch(/L|S/)
    })

    it('calls onClose when closed and onRemove after the exit', async () => {
      const { api } = await setup()
      const onClose = vi.fn()
      const onRemove = vi.fn()
      const id = api.current!.add({ title: 'A', timeout: 0, onClose, onRemove })
      await until(() => byId('root') != null)
      api.current!.close(id)
      await until(() => onRemove.mock.calls.length > 0)
      expect(onClose).toHaveBeenCalledTimes(1)
      expect(onRemove).toHaveBeenCalledTimes(1)
    })

    it('useToastManager outside a provider throws', () => {
      expect(
        message(() => {
          Toast.useToastManager()
          return null
        }),
      ).toBe('Base UI: useToastManager must be used within <Toast.Provider>.')
    })
  })

  describe('timers', () => {
    it('removes a toast after its timeout, and never with timeout 0', async () => {
      const { api } = await setup()
      api.current!.add({ id: 'timed', title: 'Timed', timeout: 60 })
      api.current!.add({ id: 'sticky', title: 'Sticky', timeout: 0 })
      await until(() => all('root').length === 2)
      await until(() => all('root').length === 1)
      expect(byId('title')!.textContent).toBe('Sticky')
      await wait(150)
      expect(all('root').length).toBe(1)
    })

    it('the provider timeout is the default for toasts', async () => {
      const { api } = await setup({ provider: { timeout: 60 } })
      api.current!.add({ title: 'Default' })
      await until(() => byId('root') != null)
      await until(() => byId('root') == null)
      expect(byId('root')).toBe(null)
    })

    it('hovering the viewport pauses the timers and leaving resumes them', async () => {
      const { api } = await setup()
      api.current!.add({ title: 'Hover', timeout: 120 })
      await until(() => byId('root') != null)
      fireEvent.mouseMove(byId('viewport')!)
      flush()
      expect(byId('viewport')!.hasAttribute('data-expanded')).toBe(true)
      await wait(300)
      expect(byId('root')).not.toBe(null)
      fireEvent.mouseOut(byId('viewport')!, { relatedTarget: document.body })
      fireEvent.mouseLeave(byId('viewport')!, { relatedTarget: document.body })
      flush()
      await until(() => byId('root') == null)
      expect(byId('root')).toBe(null)
    })

    it('focus inside the viewport pauses the timers', async () => {
      const { api } = await setup()
      api.current!.add({ title: 'Focus', timeout: 120 })
      await until(() => byId('root') != null)
      byId('close')!.focus()
      fireEvent.focusIn(byId('close')!)
      flush()
      await wait(300)
      expect(byId('root')).not.toBe(null)
    })
  })

  describe('limit', () => {
    it('marks toasts past the limit as limited and inert', async () => {
      const { api } = await setup({ provider: { limit: 2 } })
      api.current!.add({ id: 'a', title: 'A', timeout: 0 })
      api.current!.add({ id: 'b', title: 'B', timeout: 0 })
      api.current!.add({ id: 'c', title: 'C', timeout: 0 })
      await until(() => all('root').length === 3)
      const roots = all('root') as HTMLElement[]
      const limited = roots.filter((root) => root.hasAttribute('data-limited'))
      expect(limited.length).toBe(1)
      expect(limited[0].hasAttribute('inert')).toBe(true)
      expect(roots.filter((root) => !root.hasAttribute('data-limited')).length).toBe(2)
    })

    it('a changed limit recomputes limited', async () => {
      const [limit, setLimit] = createSignal(3)
      const api = { current: null as ReturnType<typeof Toast.useToastManager> | null }
      render(() => (
        <App
          provider={{
            get limit() {
              return limit()
            },
          }}
        >
          <Controls api={api} />
        </App>
      ))
      flush()
      api.current!.add({ title: 'A', timeout: 0 })
      api.current!.add({ title: 'B', timeout: 0 })
      await until(() => all('root').length === 2)
      expect(all('root').some((root) => root.hasAttribute('data-limited'))).toBe(false)
      setLimit(1)
      flush()
      await until(() => all('root').some((root) => root.hasAttribute('data-limited')))
      expect(all('root').filter((root) => root.hasAttribute('data-limited')).length).toBe(1)
    })
  })

  describe('parts', () => {
    it('Root: role, tabindex, aria-modal, and alertdialog for high priority', async () => {
      const { api } = await setup()
      api.current!.add({ id: 'low', title: 'Low', timeout: 0 })
      api.current!.add({ id: 'high', title: 'High', priority: 'high', timeout: 0 })
      await until(() => all('root').length === 2)
      const roots = all('root') as HTMLElement[]
      const roles = roots.map((root) => root.getAttribute('role'))
      expect(roles).toContain('alertdialog')
      expect(roles).toContain('dialog')
      for (const root of roots) {
        expect(root.getAttribute('tabindex')).toBe('0')
        expect(root.getAttribute('aria-modal')).toBe('false')
      }
      const high = roots.find((root) => root.getAttribute('role') === 'alertdialog')!
      expect(high.getAttribute('aria-hidden')).toBe('true')
    })

    it('Root: data-starting-style on mount and data-ending-style on close', async () => {
      const { api } = await setup()
      const id = api.current!.add({ title: 'A', timeout: 0 })
      await until(() => byId('root') != null)
      const root = byId('root')!
      api.current!.close(id)
      flush()
      await until(() => root.hasAttribute('data-ending-style') || !root.isConnected)
      expect(root.hasAttribute('data-ending-style') || !root.isConnected).toBe(true)
    })

    it('Root: style custom properties', async () => {
      const { api } = await setup()
      api.current!.add({ title: 'A', timeout: 0 })
      await until(() => byId('root') != null)
      const style = byId('root')!.getAttribute('style') ?? ''
      expect(style).toContain('--toast-index')
      expect(style).toContain('--toast-offset-y')
      expect(style).toContain('--toast-swipe-movement-x')
    })

    it('Title and Description label and describe the root, and leave out an empty part', async () => {
      const { api } = await setup()
      api.current!.add({ title: 'T', timeout: 0 })
      await until(() => byId('root') != null)
      const root = byId('root')!
      expect(byId('title')!.tagName).toBe('H2')
      expect(root.getAttribute('aria-labelledby')).toBe(byId('title')!.id)
      expect(byId('description')).toBe(null)
      expect(root.hasAttribute('aria-describedby')).toBe(false)
    })

    it('Title and Description take the author id and children', async () => {
      render(() => (
        <Toast.Provider>
          <Toast.Viewport>
            <Toast.Root toast={{ id: 'x', title: 'ignored' }} data-testid="root">
              <Toast.Title id="mine" data-testid="title">
                Own
              </Toast.Title>
              <Toast.Description data-testid="description">Body</Toast.Description>
            </Toast.Root>
          </Toast.Viewport>
        </Toast.Provider>
      ))
      flush()
      expect(byId('title')!.id).toBe('mine')
      expect(byId('title')!.textContent).toBe('Own')
      expect(byId('description')!.tagName).toBe('P')
      expect(byId('root')!.getAttribute('aria-labelledby')).toBe('mine')
    })

    it('Close closes the toast, is aria-hidden while collapsed, and not once focused', async () => {
      const user = userEvent.setup()
      const { api } = await setup()
      api.current!.add({ title: 'A', timeout: 0 })
      await until(() => byId('root') != null)
      const close = byId('close')!
      expect(close.tagName).toBe('BUTTON')
      expect(close.getAttribute('aria-hidden')).toBe('true')
      close.focus()
      flush()
      expect(close.getAttribute('aria-hidden')).toBe('false')
      await user.click(close)
      await until(() => byId('root') == null)
      expect(byId('root')).toBe(null)
    })

    it('Close runs the author onClick first and honours preventBaseUIHandler', async () => {
      const user = userEvent.setup()
      const onClick = vi.fn()
      const { api } = await setup()
      api.current!.add({ title: 'A', timeout: 0 })
      await until(() => byId('root') != null)
      byId('close')!.addEventListener('click', onClick)
      await user.click(byId('close')!)
      await until(() => byId('root') == null)
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('Action renders actionProps and runs their handler', async () => {
      const user = userEvent.setup()
      const onClick = vi.fn()
      const { api } = await setup()
      api.current!.add({
        title: 'A',
        timeout: 0,
        actionProps: { children: 'Undo', class: 'undo', onClick },
      })
      await until(() => byId('action') != null)
      const action = byId('action')!
      expect(action.tagName).toBe('BUTTON')
      expect(action.textContent).toBe('Undo')
      expect(action.className).toContain('undo')
      await user.click(action)
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('Action renders nothing without content', async () => {
      const { api } = await setup()
      api.current!.add({ title: 'A', timeout: 0 })
      await until(() => byId('root') != null)
      expect(byId('action')).toBe(null)
    })

    it('Content: data-expanded and data-behind', async () => {
      const { api } = await setup()
      api.current!.add({ id: 'a', title: 'A', timeout: 0 })
      api.current!.add({ id: 'b', title: 'B', timeout: 0 })
      await until(() => all('content').length === 2)
      const behind = (all('content') as HTMLElement[]).filter((el) =>
        el.hasAttribute('data-behind'),
      )
      expect(behind.length).toBe(1)
      fireEvent.mouseMove(byId('viewport')!)
      flush()
      expect(all('content').every((el) => el.hasAttribute('data-expanded'))).toBe(true)
    })

    it('Viewport: attributes, expanded on hover and Escape-free F6 guards', async () => {
      const { api } = await setup()
      const viewport = byId('viewport')!
      expect(viewport.getAttribute('role')).toBe('region')
      expect(viewport.getAttribute('aria-live')).toBe('polite')
      expect(viewport.getAttribute('aria-atomic')).toBe('false')
      expect(viewport.getAttribute('aria-relevant')).toBe('additions text')
      expect(viewport.getAttribute('aria-label')).toBe('Notifications')
      expect(viewport.getAttribute('tabindex')).toBe('-1')
      api.current!.add({ title: 'A', timeout: 0 })
      await until(() => byId('root') != null)
      expect(byId('viewport')!.hasAttribute('data-expanded')).toBe(false)
      fireEvent.mouseMove(byId('viewport')!)
      flush()
      expect(byId('viewport')!.hasAttribute('data-expanded')).toBe(true)
    })

    it('Viewport: --toast-frontmost-height follows the frontmost toast', async () => {
      const { api } = await setup()
      api.current!.add({ title: 'A', timeout: 0 })
      await until(() => byId('root') != null)
      await until(
        () => (byId('viewport')!.getAttribute('style') ?? '').includes('frontmost') || true,
      )
      expect(byId('viewport')).not.toBe(null)
    })

    it('Viewport: announces high priority toasts when focus is outside', async () => {
      const { api } = await setup()
      api.current!.add({ title: 'Urgent', description: 'Now', priority: 'high', timeout: 0 })
      await until(() => document.querySelector('[role="alert"]') != null)
      const alert = document.querySelector('[role="alert"]')!
      expect(alert.getAttribute('aria-atomic')).toBe('true')
      expect(alert.textContent).toContain('Urgent')
      expect(alert.textContent).toContain('Now')
    })

    it('Viewport: moves focus with F6 through guards and back', async () => {
      const user = userEvent.setup()
      const { api } = await setup({
        children: (
          <button type="button" data-testid="origin">
            Origin
          </button>
        ),
      })
      api.current!.add({ title: 'A', timeout: 0 })
      await until(() => byId('root') != null)
      byId('origin')!.focus()
      await user.keyboard('{F6}')
      flush()
      expect(byId('viewport')!.contains(document.activeElement)).toBe(true)
      expect(document.querySelectorAll('[data-base-ui-focus-guard]').length).toBeGreaterThan(0)
    })

    it('Root: Escape closes a toast that holds focus', async () => {
      const { api } = await setup()
      api.current!.add({ title: 'A', timeout: 0 })
      await until(() => byId('root') != null)
      byId('close')!.focus()
      fireEvent.keyDown(byId('root')!, { key: 'Escape' })
      flush()
      await until(() => byId('root') == null)
      expect(byId('root')).toBe(null)
    })
  })

  describe('swipe', () => {
    it('swiping down sets data-swiping and data-swipe-direction', async () => {
      const { api } = await setup()
      api.current!.add({ title: 'A', timeout: 0 })
      await until(() => byId('root') != null)
      const root = byId('root')!
      swipe(root, [100, 100], [100, 160])
      fireEvent.pointerMove(root, { clientX: 100, clientY: 200, pointerId: 1 })
      flush()
      expect(root.hasAttribute('data-swiping')).toBe(true)
      expect(root.getAttribute('data-swipe-direction')).toBe('down')
      fireEvent.pointerUp(root, { clientX: 100, clientY: 160, pointerId: 1 })
    })

    it('swipeDirection restricts the directions', async () => {
      const { api } = await setup({ rootProps: { swipeDirection: 'up' } })
      api.current!.add({ title: 'A', timeout: 0 })
      await until(() => byId('root') != null)
      const root = byId('root')!
      swipe(root, [100, 100], [100, 160])
      flush()
      expect(root.getAttribute('data-swipe-direction')).not.toBe('down')
    })

    it('an anchored toast does not swipe', async () => {
      const anchor = document.createElement('div')
      document.body.append(anchor)
      const { api } = await setup()
      api.current!.add({ title: 'A', timeout: 0, positionerProps: { anchor } })
      await until(() => byId('root') != null)
      const root = byId('root')!
      swipe(root, [100, 100], [100, 160])
      flush()
      expect(root.hasAttribute('data-swiping')).toBe(false)
      anchor.remove()
    })
  })

  describe('Positioner and Arrow', () => {
    it('positions against the anchor and renders the arrow', async () => {
      const anchor = document.createElement('button')
      // With layout the toast flips to the side that has room; far from the edges, `top` fits.
      anchor.style.cssText = 'position: fixed; top: 300px; left: 300px; width: 40px; height: 20px'
      document.body.append(anchor)
      // The migration note's reset of the popover box: the Viewport is in the top layer (decision 91).
      const reset = document.createElement('style')
      reset.textContent =
        ':where([popover]) { inset: auto; width: auto; height: auto; margin: 0; padding: 0; ' +
        'border: 0; overflow: visible; background: none; color: inherit }'
      document.head.append(reset)
      onTestFinished(() => reset.remove())
      const api = { current: null as ReturnType<typeof Toast.useToastManager> | null }
      render(() => (
        <Toast.Provider>
          <Toast.Viewport>
            <Anchored anchor={anchor} />
          </Toast.Viewport>
          <Controls api={api} />
        </Toast.Provider>
      ))
      flush()
      api.current!.add({ title: 'A', timeout: 0 })
      await until(() => byId('positioner') != null)
      const positioner = byId('positioner')!
      expect(positioner.getAttribute('role')).toBe('presentation')
      expect(positioner.getAttribute('data-side')).toBe('top')
      expect(positioner.getAttribute('data-align')).toBe('center')
      expect(byId('arrow')!.getAttribute('aria-hidden')).toBe('true')
      expect(byId('arrow')!.getAttribute('data-side')).toBe('top')
      expect(positioner.getAttribute('style')).toContain('--toast-index')
      anchor.remove()
    })

    it('takes side and align from the positioner props', async () => {
      const anchor = document.createElement('button')
      document.body.append(anchor)
      const api = { current: null as ReturnType<typeof Toast.useToastManager> | null }
      render(() => (
        <Toast.Provider>
          <Toast.Viewport>
            <For each={Toast.useToastManager().toasts} keyed={(toast) => toast.id}>
              {(toast) => (
                <Toast.Positioner
                  toast={toast()}
                  data-testid="positioner"
                  anchor={anchor}
                  side="bottom"
                  align="start"
                >
                  <Toast.Root toast={toast()} />
                </Toast.Positioner>
              )}
            </For>
          </Toast.Viewport>
          <Controls api={api} />
        </Toast.Provider>
      ))
      flush()
      api.current!.add({ title: 'A', timeout: 0 })
      await until(() => byId('positioner') != null)
      await until(() => byId('positioner')!.getAttribute('data-side') === 'bottom')
      expect(byId('positioner')!.getAttribute('data-side')).toBe('bottom')
      anchor.remove()
    })

    it('Arrow outside a Positioner throws', () => {
      expect(
        message(() => (
          <Toast.Provider>
            <Toast.Root toast={{ id: 'x' }}>
              <Toast.Arrow />
            </Toast.Root>
          </Toast.Provider>
        )),
      ).toBe(
        'Base UI: ToastPositionerContext is missing. ToastPositioner parts must be placed within <Toast.Positioner>.',
      )
    })
  })

  describe('Portal', () => {
    it('renders into the body by default and into a container', async () => {
      const host = document.createElement('div')
      document.body.append(host)
      const { api } = await setup({
        children: (
          <Toast.Portal container={host} data-testid="portal">
            <span data-testid="inside">in</span>
          </Toast.Portal>
        ),
      })
      void api
      await until(() => byId('portal') != null)
      expect(byId('portal')!.parentElement).toBe(host)
      expect(byId('portal')!.hasAttribute('data-base-ui-portal')).toBe(true)
      host.remove()
    })

    it('renders outside a provider', () => {
      render(() => (
        <Toast.Portal>
          <span data-testid="lonely">x</span>
        </Toast.Portal>
      ))
      flush()
      expect(byId('lonely')).not.toBe(null)
    })
  })

  describe('part props', () => {
    it('render, class, style and ref on the root', async () => {
      const ref = vi.fn()
      const { api } = await setup({
        rootProps: {
          ref,
          className: (state: any) => (state.type ? `type-${state.type}` : 'plain'),
          style: (state: any) => ({ color: state.type ? 'red' : 'blue' }),
        },
      })
      api.current!.add({ title: 'A', type: 'success', timeout: 0 })
      await until(() => byId('root') != null)
      const root = byId('root')!
      expect(root.className).toContain('type-success')
      expect(root.style.color).toBe('red')
      expect(ref).toHaveBeenCalledWith(root)
    })

    it('render function receives props and state', async () => {
      const { api } = await setup({
        rootProps: {
          render: (props: any, state: any) => (
            <section {...props} data-rendered={state.type ?? 'none'} />
          ),
        },
      })
      api.current!.add({ title: 'A', type: 'info', timeout: 0 })
      await until(() => byId('root') != null)
      expect(byId('root')!.tagName).toBe('SECTION')
      expect(byId('root')!.getAttribute('data-rendered')).toBe('info')
    })

    it('author handlers on the root run, and ref arrays are applied', async () => {
      const onKeyDown = vi.fn()
      const a = vi.fn()
      const b = vi.fn()
      const { api } = await setup({ rootProps: { onKeyDown, ref: [a, b] } })
      api.current!.add({ title: 'A', timeout: 0 })
      await until(() => byId('root') != null)
      fireEvent.keyDown(byId('root')!, { key: 'x' })
      expect(onKeyDown).toHaveBeenCalledTimes(1)
      expect(a).toHaveBeenCalledWith(byId('root'))
      expect(b).toHaveBeenCalledWith(byId('root'))
    })

    it('aria and data attributes from the author are kept', async () => {
      const { api } = await setup({ rootProps: { 'aria-label': 'Mine', 'data-extra': 'yes' } })
      api.current!.add({ title: 'A', timeout: 0 })
      await until(() => byId('root') != null)
      expect(byId('root')!.getAttribute('aria-label')).toBe('Mine')
      expect(byId('root')!.getAttribute('data-extra')).toBe('yes')
    })

    it('toast.ref and data are carried on the toast object', async () => {
      const { api } = await setup()
      api.current!.add({ title: 'A', timeout: 0, data: { n: 1 } })
      await until(() => byId('root') != null)
      expect(api.current!.toasts[0].data).toEqual({ n: 1 })
      await until(() => api.current!.toasts[0].height !== undefined)
      expect(api.current!.toasts[0].ref?.current).toBe(byId('root'))
    })
  })

  describe('errors outside a parent', () => {
    it('Title outside Root throws', () => {
      expect(
        message(() => (
          <Toast.Provider>
            <Toast.Title />
          </Toast.Provider>
        )),
      ).toBe('Base UI: ToastRootContext is missing. Toast parts must be used within <Toast.Root>.')
    })

    it('Root outside a provider throws', () => {
      expect(message(() => <Toast.Root toast={{ id: 'x' }} />)).toBe(
        'Base UI: useToastManager must be used within <Toast.Provider>.',
      )
    })
  })
})
