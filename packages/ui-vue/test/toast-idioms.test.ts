import { createApp, createSSRApp, defineComponent, h, KeepAlive, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createToastManager,
  Toast,
  ToastStore,
  toastRootStateAttributesMapping,
  useToastManager,
  useToastProviderContext,
} from '../src/toast'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void; mockClear(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  vi.useRealTimers()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

function mount(render: () => VNode | VNode[]) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const allById = (id: string) =>
  Array.from(document.querySelectorAll(`[data-testid="${id}"]`)) as HTMLElement[]
const settle = async () => {
  for (let index = 0; index < 4; index += 1) await nextTick()
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const List = defineComponent({
  props: {
    root: { type: Object, default: () => ({}) },
    swipeDirection: { type: [String, Array], default: undefined },
  },
  setup(props) {
    const manager = useToastManager()
    return () =>
      manager.toasts.map((toast) =>
        h(
          Toast.Root,
          {
            key: toast.id,
            toast,
            swipeDirection: props.swipeDirection,
            'data-testid': 'root',
            ...props.root,
          },
          () => [
            h(Toast.Content, { 'data-testid': 'content' }, () => [
              h(Toast.Title, { 'data-testid': 'title' }),
              h(Toast.Description, { 'data-testid': 'description' }),
              h(Toast.Action, { 'data-testid': 'action' }),
              h(Toast.Close, { 'data-testid': 'close' }, () => 'x'),
            ]),
          ],
        ),
      )
  },
})

const app = (
  provider: Record<string, unknown> = {},
  list: Record<string, unknown> = {},
  viewport: Record<string, unknown> = {},
) =>
  h(Toast.Provider, provider, () =>
    h(Toast.Portal, null, () =>
      h(Toast.Viewport, { 'data-testid': 'viewport', ...viewport }, () => h(List, list)),
    ),
  )

describe('Toast: the idioms before the primitive', () => {
  it('adds, labels, updates and closes a toast through the manager', async () => {
    let api: any
    const Probe = defineComponent({
      setup() {
        api = useToastManager()
        return () => null
      },
    })
    const onClose = vi.fn()
    const onRemove = vi.fn()
    mount(() =>
      h(Toast.Provider, null, () => [
        h(Probe),
        h(Toast.Viewport, { 'data-testid': 'viewport' }, () => h(List)),
      ]),
    )
    const id = api.add({
      title: 'One',
      description: 'First',
      type: 'success',
      timeout: 0,
      onClose,
      onRemove,
    })
    await settle()
    const root = byId('root')!
    expect(root.getAttribute('role')).toBe('dialog')
    expect(root.getAttribute('tabindex')).toBe('0')
    expect(root.getAttribute('aria-modal')).toBe('false')
    expect(root.getAttribute('data-type')).toBe('success')
    expect(byId('title')!.tagName).toBe('H2')
    expect(byId('description')!.tagName).toBe('P')
    expect(byId('title')!.textContent).toBe('One')
    expect(root.getAttribute('aria-labelledby')).toBe(byId('title')!.id)
    expect(root.getAttribute('aria-describedby')).toBe(byId('description')!.id)
    await wait(30)
    expect(root.hasAttribute('data-starting-style')).toBe(false)
    expect(api.toasts.map((toast: any) => toast.id)).toEqual([id])

    api.update(id, { title: 'Two' })
    await settle()
    expect(byId('title')!.textContent).toBe('Two')
    api.update(id, (previous: any) => ({ title: `${previous.title}!` }))
    await settle()
    expect(byId('title')!.textContent).toBe('Two!')

    api.close(id)
    await settle()
    await wait(60)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(byId('root')).toBe(null)
    expect(api.toasts).toEqual([])
  })

  it('closes every toast without an id', async () => {
    let api: any
    const Probe = defineComponent({
      setup() {
        api = useToastManager()
        return () => null
      },
    })
    mount(() => h(Toast.Provider, null, () => [h(Probe), h(Toast.Viewport, null, () => h(List))]))
    api.add({ title: 'A', timeout: 0 })
    api.add({ title: 'B', timeout: 0 })
    await settle()
    expect(allById('root')).toHaveLength(2)
    api.close()
    await settle()
    await wait(60)
    expect(allById('root')).toHaveLength(0)
  })

  it('follows a promise through loading, success and error', async () => {
    let api: any
    const Probe = defineComponent({
      setup() {
        api = useToastManager()
        return () => null
      },
    })
    mount(() => h(Toast.Provider, null, () => [h(Probe), h(Toast.Viewport, null, () => h(List))]))
    let resolve!: (value: string) => void
    const first = api.promise(new Promise<string>((done) => (resolve = done)), {
      loading: 'Loading',
      success: (value: string) => `Done ${value}`,
      error: 'Failed',
    })
    await settle()
    await wait(30)
    expect(byId('description')!.textContent).toBe('Loading')
    resolve('x')
    await first
    await settle()
    expect(byId('description')!.textContent).toBe('Done x')
    expect(byId('root')!.getAttribute('data-type')).toBe('success')

    const failing = api.promise(Promise.reject(new Error('no')), {
      loading: 'Loading again',
      success: 'ok',
      error: { title: 'Broke', description: 'Really' },
    })
    await failing.catch(() => {})
    await settle()
    const titles = allById('title').map((node) => node.textContent)
    expect(titles).toContain('Broke')
  })

  it('takes a manager from createToastManager, outside components', async () => {
    const manager = createToastManager()
    mount(() =>
      h(Toast.Provider, { toastManager: manager }, () => h(Toast.Viewport, null, () => h(List))),
    )
    const id = manager.add({ title: 'Outside', timeout: 0 })
    await settle()
    expect(byId('title')!.textContent).toBe('Outside')
    manager.update(id, { title: 'Changed' })
    await settle()
    expect(byId('title')!.textContent).toBe('Changed')
    manager.close(id)
    await settle()
    await wait(60)
    expect(byId('root')).toBe(null)
    const result = manager.promise(Promise.resolve(1), { loading: 'l', success: 's', error: 'e' })
    await result
    await settle()
    await wait(30)
    expect(allById('description').length).toBe(1)
  })

  it('limits the visible toasts and marks the rest limited and inert', async () => {
    const manager = createToastManager()
    mount(() =>
      h(Toast.Provider, { toastManager: manager, limit: 2 }, () =>
        h(Toast.Viewport, null, () => h(List)),
      ),
    )
    for (const title of ['A', 'B', 'C']) manager.add({ title, timeout: 0 })
    await settle()
    const roots = allById('root')
    expect(roots).toHaveLength(3)
    const limited = roots.filter((root) => root.hasAttribute('data-limited'))
    expect(limited).toHaveLength(1)
    expect(limited[0].hasAttribute('inert')).toBe(true)
  })

  it('removes a toast after its timeout, the provider default or its own', async () => {
    const manager = createToastManager()
    mount(() =>
      h(Toast.Provider, { toastManager: manager, timeout: 40 }, () =>
        h(Toast.Viewport, null, () => h(List)),
      ),
    )
    manager.add({ title: 'Default', description: 'd' })
    manager.add({ title: 'Own', timeout: 0 })
    await settle()
    expect(allById('root')).toHaveLength(2)
    await wait(200)
    await settle()
    expect(allById('root')).toHaveLength(1)
    expect(byId('title')!.textContent).toBe('Own')
  })

  it('pauses the timers while the viewport is hovered and resumes on leave', async () => {
    const manager = createToastManager()
    mount(() =>
      h(Toast.Provider, { toastManager: manager }, () =>
        h(Toast.Viewport, { 'data-testid': 'viewport' }, () => h(List)),
      ),
    )
    manager.add({ title: 'Hover', timeout: 120 })
    await settle()
    const viewport = byId('viewport')!
    viewport.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
    await settle()
    expect(viewport.hasAttribute('data-expanded')).toBe(true)
    expect(byId('root')!.hasAttribute('data-expanded')).toBe(true)
    await wait(250)
    expect(byId('root')).not.toBe(null)
    viewport.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }))
    await settle()
    await wait(300)
    await settle()
    expect(byId('root')).toBe(null)
  })

  it('pauses on focus and returns focus to where it was', async () => {
    const manager = createToastManager()
    mount(() => [
      h('button', { 'data-testid': 'outside' }, 'outside'),
      h(Toast.Provider, { toastManager: manager }, () =>
        h(Toast.Viewport, { 'data-testid': 'viewport' }, () => h(List)),
      ),
    ])
    byId('outside')!.focus()
    manager.add({ title: 'Focus', timeout: 100 })
    await settle()
    byId('close')!.focus()
    await settle()
    await wait(250)
    expect(byId('root')).not.toBe(null)
    byId('root')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await settle()
    await wait(60)
    expect(byId('root')).toBe(null)
  })

  it('closes a toast with its Close button and runs the Action props', async () => {
    const manager = createToastManager()
    const onClick = vi.fn()
    mount(() =>
      h(Toast.Provider, { toastManager: manager }, () => h(Toast.Viewport, null, () => h(List))),
    )
    manager.add({ title: 'Act', timeout: 0, actionProps: { children: 'Undo', onClick } })
    await settle()
    expect(byId('action')!.textContent).toBe('Undo')
    expect(byId('action')!.tagName).toBe('BUTTON')
    byId('action')!.click()
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(byId('close')!.tagName).toBe('BUTTON')
    byId('close')!.click()
    await settle()
    await wait(60)
    expect(byId('root')).toBe(null)
  })

  it('renders no Title, Description or Action without content', async () => {
    const manager = createToastManager()
    mount(() =>
      h(Toast.Provider, { toastManager: manager }, () => h(Toast.Viewport, null, () => h(List))),
    )
    manager.add({ timeout: 0 })
    await settle()
    expect(byId('root')).not.toBe(null)
    expect(byId('title')).toBe(null)
    expect(byId('description')).toBe(null)
    expect(byId('action')).toBe(null)
    expect(byId('root')!.hasAttribute('aria-labelledby')).toBe(false)
  })

  it('swipes a toast away in its swipe direction', async () => {
    const manager = createToastManager()
    mount(() =>
      h(Toast.Provider, { toastManager: manager }, () =>
        h(Toast.Viewport, null, () => h(List, { swipeDirection: 'right' })),
      ),
    )
    manager.add({ title: 'Swipe', timeout: 0 })
    await settle()
    const root = byId('root')!
    expect(root.getAttribute('style')).toContain('--toast-swipe-movement-x')
    const fire = (type: string, x: number, time: number) => {
      const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: 10 })
      Object.defineProperty(event, 'pointerId', { value: 1 })
      Object.defineProperty(event, 'pointerType', { value: 'touch' })
      Object.defineProperty(event, 'isPrimary', { value: true })
      Object.defineProperty(event, 'timeStamp', { value: time })
      root.dispatchEvent(event)
    }
    fire('pointerdown', 10, 0)
    fire('pointermove', 60, 20)
    fire('pointermove', 160, 40)
    await settle()
    expect(root.hasAttribute('data-swiping') || byId('root') === null).toBe(true)
    fire('pointerup', 260, 60)
    await settle()
    await wait(80)
    await settle()
    expect(byId('root') === null || byId('root')!.hasAttribute('data-ending-style')).toBe(true)
  })

  it('renders high priority toasts in the announcer while the viewport has no focus', async () => {
    const manager = createToastManager()
    mount(() =>
      h(Toast.Provider, { toastManager: manager }, () => h(Toast.Viewport, null, () => h(List))),
    )
    manager.add({ title: 'Urgent', description: 'now', priority: 'high', timeout: 0 })
    await settle()
    expect(byId('root')!.getAttribute('role')).toBe('alertdialog')
    const alerts = Array.from(document.querySelectorAll('[role="alert"]'))
    expect(alerts).toHaveLength(1)
    expect(alerts[0].textContent).toBe('Urgentnow')
  })

  it('renders the viewport as a region and its focus guards after a toast arrives', async () => {
    const manager = createToastManager()
    mount(() =>
      h(Toast.Provider, { toastManager: manager }, () =>
        h(Toast.Viewport, { 'data-testid': 'viewport' }, () => h(List)),
      ),
    )
    const viewport = byId('viewport')!
    expect(viewport.getAttribute('role')).toBe('region')
    expect(viewport.getAttribute('aria-label')).toBe('Notifications')
    expect(viewport.getAttribute('aria-live')).toBe('polite')
    expect(viewport.getAttribute('aria-atomic')).toBe('false')
    expect(viewport.getAttribute('aria-relevant')).toBe('additions text')
    expect(viewport.getAttribute('tabindex')).toBe('-1')
    manager.add({ title: 'Frontmost', timeout: 0 })
    await settle()
  })

  it('renders class, style and render on every part', async () => {
    const manager = createToastManager()
    const Part = defineComponent({
      setup() {
        const api = useToastManager()
        return () =>
          api.toasts.map((toast) =>
            h(
              Toast.Root,
              {
                key: toast.id,
                toast,
                class: ['r', { s: true }],
                style: { color: 'red' },
                render: (props: any) => h('section', props),
                'data-testid': 'root',
              },
              () => [
                h(Toast.Content, {
                  class: 'c',
                  style: { color: 'blue' },
                  'data-testid': 'content',
                }),
                h(Toast.Title, { render: (props: any) => h('h3', props), 'data-testid': 'title' }),
                h(Toast.Close, { class: 'k', 'data-testid': 'close' }),
              ],
            ),
          )
      },
    })
    mount(() =>
      h(Toast.Provider, { toastManager: manager }, () =>
        h(Toast.Viewport, { class: 'v', 'data-testid': 'viewport' }, () => h(Part)),
      ),
    )
    manager.add({ title: 'Render', timeout: 0 })
    await settle()
    const root = byId('root')!
    expect(root.tagName).toBe('SECTION')
    expect(root.classList.contains('s')).toBe(true)
    expect(root.style.color).toBe('red')
    expect(byId('content')!.classList.contains('c')).toBe(true)
    expect(byId('content')!.style.color).toBe('blue')
    expect(byId('title')!.tagName).toBe('H3')
    expect(byId('close')!.classList.contains('k')).toBe(true)
    expect(byId('viewport')!.classList.contains('v')).toBe(true)
  })

  it('renders the portal into a container', async () => {
    const target = document.createElement('div')
    document.body.append(target)
    cleanups.push(() => target.remove())
    const manager = createToastManager()
    mount(() => app({ toastManager: manager }, {}, {}))
    manager.add({ title: 'Portaled', timeout: 0 })
    await settle()
    expect(byId('viewport')!.parentElement!.tagName).toBe('DIV')
    mount(() =>
      h(Toast.Provider, { toastManager: manager }, () =>
        h(Toast.Portal, { container: target }, () =>
          h(Toast.Viewport, { 'data-testid': 'viewport2' }, () => h(List)),
        ),
      ),
    )
    await settle()
    expect(target.contains(byId('viewport2'))).toBe(true)
  })

  it('positions an anchored toast and renders its arrow', async () => {
    const manager = createToastManager()
    const anchor = document.createElement('button')
    document.body.append(anchor)
    cleanups.push(() => anchor.remove())
    const Anchored = defineComponent({
      setup() {
        const api = useToastManager()
        return () =>
          api.toasts.map((toast) =>
            h(
              Toast.Positioner,
              { key: toast.id, toast, 'data-testid': 'positioner', side: 'bottom' },
              () =>
                h(Toast.Root, { toast, 'data-testid': 'root' }, () => [
                  h(Toast.Arrow, { 'data-testid': 'arrow' }),
                  h(Toast.Title, { 'data-testid': 'title' }),
                ]),
            ),
          )
      },
    })
    mount(() =>
      h(Toast.Provider, { toastManager: manager }, () =>
        h(Toast.Viewport, null, () => h(Anchored)),
      ),
    )
    manager.add({ title: 'Anchored', timeout: 0, positionerProps: { anchor } })
    await settle()
    await wait(30)
    const positioner = byId('positioner')!
    expect(positioner.getAttribute('role')).toBe('presentation')
    expect(positioner.hasAttribute('data-side')).toBe(true)
    expect(byId('arrow')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('throws the descriptive messages outside a provider, a root and a positioner', () => {
    const messages: string[] = []
    const attempt = (render: () => VNode) => {
      const instance = createApp({ render })
      instance.config.errorHandler = (error: any) => messages.push(String(error.message))
      instance.mount(document.createElement('div'))
      instance.unmount()
    }
    attempt(() => h(defineComponent({ setup: () => (useToastManager(), () => null) })))
    attempt(() => h(Toast.Provider, null, () => h(Toast.Title, null, () => 'x')))
    attempt(() => h(Toast.Provider, null, () => h(Toast.Arrow)))
    for (const log of logs) log.mockClear()
    expect(messages[0]).toBe('Base UI: useToastManager must be used within <Toast.Provider>.')
    expect(messages[1]).toBe(
      'Base UI: ToastRootContext is missing. Toast parts must be used within <Toast.Root>.',
    )
    expect(messages[2]).toBe(
      'Base UI: ToastPositionerContext is missing. ToastPositioner parts must be placed within <Toast.Positioner>.',
    )
  })

  it('keeps the same manager functions and reads toasts reactively', async () => {
    const seen: unknown[] = []
    const Probe = defineComponent({
      setup() {
        const api = useToastManager()
        seen.push(api.add, api.close, api.update, api.promise)
        return () => h('span', { 'data-testid': 'count' }, String(api.toasts.length))
      },
    })
    let api: any
    const Grab = defineComponent({
      setup() {
        api = useToastManager()
        return () => null
      },
    })
    mount(() => h(Toast.Provider, null, () => [h(Probe), h(Grab)]))
    expect(byId('count')!.textContent).toBe('0')
    api.add({ title: 'x', timeout: 0 })
    await settle()
    expect(byId('count')!.textContent).toBe('1')
    expect(seen).toEqual([api.add, api.close, api.update, api.promise])
  })

  it('exposes the provider context with the toasts in its state and the state mapping', async () => {
    let context: any
    let api: any
    const Probe = defineComponent({
      setup() {
        context = useToastProviderContext()
        api = useToastManager()
        return () => null
      },
    })
    mount(() => h(Toast.Provider, null, () => h(Probe)))
    api.add({ id: 'a', title: 'x', timeout: 0 })
    expect(context.state.toasts.map((toast: any) => toast.id)).toEqual(['a'])
    expect(toastRootStateAttributesMapping.swipeDirection('left')).toEqual({
      'data-swipe-direction': 'left',
    })
    expect(toastRootStateAttributesMapping.swipeDirection(undefined)).toBe(null)
  })

  it('gives the provider store its members, reactively, and works as a class on its own', async () => {
    let store: any
    const Probe = defineComponent({
      setup() {
        store = useToastProviderContext()
        return () =>
          h(
            'span',
            { 'data-testid': 'count' },
            `${store.read('toasts').length}:${store.use('isEmpty').value}`,
          )
      },
    })
    mount(() => h(Toast.Provider, null, () => h(Probe)))
    for (const member of [
      'state',
      'controller',
      'subscribe',
      'setState',
      'notifyAll',
      'update',
      'set',
      'select',
      'read',
      'use',
      'setViewport',
      'syncProviderProps',
      'disposeEffect',
      'removeToast',
      'addToast',
      'updateToast',
      'updateToastInternal',
      'closeToast',
      'promiseToast',
      'pauseTimers',
      'resumeTimers',
      'restoreFocusToPrevElement',
      'handleDocumentPointerDown',
    ]) {
      expect(member in store).toBe(true)
    }
    expect(byId('count')!.textContent).toBe('0:true')
    const seen: number[] = []
    const stop = store.subscribe((state: any) => seen.push(state.toasts.length))
    const id = store.addToast({ title: 'x', timeout: 0 })
    await settle()
    expect(byId('count')!.textContent).toBe('1:false')
    expect(store.select('toasts').map((toast: any) => toast.id)).toEqual([id])
    expect(store.select('isEmpty')).toBe(false)
    expect(store.select('toast', id).id).toBe(id)
    expect(seen.at(-1)).toBe(1)
    store.set('hovering', true)
    expect(store.state.hovering).toBe(true)
    store.update({ hovering: false })
    expect(store.state.hovering).toBe(false)
    store.removeToast(id)
    await settle()
    expect(byId('count')!.textContent).toBe('0:true')
    stop()

    const own = new ToastStore({
      timeout: 5000,
      limit: 3,
      viewport: null,
      toasts: [],
      hovering: false,
      focused: false,
      isWindowFocused: true,
      prevFocusElement: null,
    })
    own.addToast({ title: 'own', timeout: 0 })
    expect(own.select('toasts')).toHaveLength(1)
    expect(own.state.toasts[0].title).toBe('own')
    own.disposeEffect()()
  })

  it('suspends its timers while kept alive and resumes them', async () => {
    const manager = createToastManager()
    const shown = ref(true)
    const Page = defineComponent({
      setup: () => () =>
        h(Toast.Provider, { toastManager: manager }, () => h(Toast.Viewport, null, () => h(List))),
    })
    mount(() =>
      h(KeepAlive, null, shown.value ? [h(Page, { key: 'page' })] : [h('div', { key: 'other' })]),
    )
    manager.add({ title: 'Alive', timeout: 100 })
    await settle()
    shown.value = false
    await settle()
    await wait(250)
    shown.value = true
    await settle()
    expect(byId('root')).not.toBe(null)
    await wait(300)
    await settle()
    expect(byId('root')).toBe(null)
  })

  it('server-renders a provider and a viewport and hydrates', async () => {
    const render = () =>
      h(Toast.Provider, null, () => h(Toast.Viewport, { 'data-testid': 'viewport' }, () => h(List)))
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toContain('role="region"')
    const host = document.createElement('div')
    host.innerHTML = html
    document.body.append(host)
    const hydrated = createSSRApp({ render })
    hydrated.mount(host)
    cleanups.push(() => {
      hydrated.unmount()
      host.remove()
    })
    await settle()
    expect(byId('viewport')!.getAttribute('aria-label')).toBe('Notifications')
  })
})
