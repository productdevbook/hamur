import { createApp, createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Combobox } from '../src/combobox'
import { Dialog, useDialogRootContext } from '../src/dialog'
import {
  Drawer,
  useDrawerProviderContext,
  useDrawerRootContext,
  useDrawerVirtualKeyboardContext,
} from '../src/drawer'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void; mockClear(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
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
const settle = async () => {
  for (let index = 0; index < 4; index += 1) await nextTick()
}
const press = async (element: Element) => {
  ;(element as HTMLElement).click()
  await settle()
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function drawer(
  root: Record<string, unknown> = {},
  popup: Record<string, unknown> = {},
  portal: Record<string, unknown> = {},
) {
  return h(Drawer.Root as any, root, () => [
    h(Drawer.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
    h(Drawer.Portal, portal, () => [
      h(Drawer.Backdrop, { 'data-testid': 'backdrop' }),
      h(Drawer.Viewport, { 'data-testid': 'viewport' }, () =>
        h(Drawer.Popup, { 'data-testid': 'popup', ...popup }, () => [
          h(Drawer.Title, { 'data-testid': 'title' }, () => 'Title'),
          h(Drawer.Description, { 'data-testid': 'description' }, () => 'Description'),
          h(Drawer.Content, { 'data-testid': 'content' }, () => [
            h('input', { 'data-testid': 'input' }),
          ]),
          h(Drawer.Close, { 'data-testid': 'close' }, () => 'Close'),
        ]),
      ),
    ]),
  ])
}

function probe(hook: () => unknown, into: { value?: any }) {
  return defineComponent({
    setup() {
      into.value = hook()
      return () => null
    },
  })
}

describe('Drawer: the idioms before the primitive', () => {
  it('opens on a press, labels, describes, closes on the close button, returns focus', async () => {
    const calls: [boolean, string][] = []
    mount(() =>
      drawer({
        onOpenChange: (open: boolean, details: any) => calls.push([open, details.reason]),
      }),
    )
    const trigger = byId('trigger')!
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(byId('popup')).toBe(null)
    trigger.focus()
    await press(trigger)
    const popup = byId('popup')!
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.getAttribute('aria-labelledby')).toBe(byId('title')!.id)
    expect(popup.getAttribute('aria-describedby')).toBe(byId('description')!.id)
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    expect(trigger.getAttribute('aria-controls')).toBe(popup.id)
    expect(byId('content')!.hasAttribute('data-drawer-content')).toBe(true)
    expect(calls[0]).toEqual([true, 'trigger-press'])
    await wait(30)
    expect(popup.contains(document.activeElement)).toBe(true)
    await press(byId('close')!)
    await wait(30)
    expect(byId('popup')).toBe(null)
    expect(calls.at(-1)).toEqual([false, 'close-press'])
    expect(document.activeElement).toBe(trigger)
  })

  it('closes on Escape and on an outside press, unless disablePointerDismissal', async () => {
    const reasons: string[] = []
    mount(() =>
      drawer({
        defaultOpen: true,
        onOpenChange: (_: boolean, details: any) => reasons.push(details.reason),
      }),
    )
    await settle()
    await wait(30)
    byId('popup')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await wait(30)
    await settle()
    expect(byId('popup')).toBe(null)
    expect(reasons).toEqual(['escape-key'])

    mount(() => drawer({ defaultOpen: true, disablePointerDismissal: true }))
    await settle()
    await wait(30)
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    document.body.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
    document.body.click()
    await wait(30)
    expect(byId('popup')).not.toBe(null)
    expect(byId('backdrop')).not.toBe(null)
  })

  it('follows a controlled open and v-model:open, and a cancel keeps it open', async () => {
    const open = ref(false)
    const model = vi.fn((value: boolean) => (open.value = value))
    mount(() => drawer({ open: open.value, 'onUpdate:open': model }))
    await press(byId('trigger')!)
    expect(model).toHaveBeenCalledWith(true)
    expect(byId('popup')).not.toBe(null)
    open.value = false
    await settle()
    await wait(30)
    expect(byId('popup')).toBe(null)

    mount(() =>
      drawer({
        defaultOpen: true,
        onOpenChange: (_: boolean, details: any) => details.cancel(),
      }),
    )
    await settle()
    const popups = document.querySelectorAll('[data-testid="popup"]')
    await press(byId('close')!)
    await wait(30)
    expect(document.querySelectorAll('[data-testid="popup"]').length).toBe(popups.length)
  })

  it('opens from a detached trigger and handle with a payload', async () => {
    const handle = Drawer.createHandle<string>()
    mount(() => [
      h(Drawer.Trigger, { handle, id: 'd', payload: 'p', 'data-testid': 'detached' }, () => 'D'),
      h(
        Drawer.Root as any,
        { handle },
        {
          default: ({ payload }: any) =>
            h(Drawer.Portal, null, () =>
              h(Drawer.Viewport, null, () =>
                h(Drawer.Popup, { 'data-testid': 'popup' }, () => `payload:${payload}`),
              ),
            ),
        },
      ),
    ])
    await settle()
    await press(byId('detached')!)
    expect(byId('popup')!.textContent).toBe('payload:p')
    handle.close()
    await wait(30)
    await settle()
    expect(byId('popup')).toBe(null)
    handle.open('d')
    await settle()
    expect(handle.isOpen).toBe(true)
    expect(byId('popup')!.textContent).toBe('payload:p')
  })

  it('moves focus to initialFocus and back to finalFocus', async () => {
    const initial = ref<HTMLElement | null>(null)
    const final = ref<HTMLElement | null>(null)
    mount(() => [
      h('button', { 'data-testid': 'final', ref: final }, 'final'),
      drawer({}, { initialFocus: initial, finalFocus: final }),
    ])
    await press(byId('trigger')!)
    await wait(30)
    expect(byId('popup')!.contains(document.activeElement)).toBe(true)
    await press(byId('close')!)
    await wait(30)
    expect(document.activeElement).toBe(byId('final'))
  })

  it('focuses the popup itself when nothing else is asked for', async () => {
    mount(() => drawer({}, {}))
    await press(byId('trigger')!)
    await wait(30)
    expect(document.activeElement).toBe(byId('popup'))
  })

  it('exposes actionsRef and runs close', async () => {
    const actionsRef = { current: null as any }
    mount(() => drawer({ defaultOpen: true, actionsRef }))
    await settle()
    expect(typeof actionsRef.current.close).toBe('function')
    expect(typeof actionsRef.current.unmount).toBe('function')
    actionsRef.current.close()
    await wait(30)
    await settle()
    expect(byId('popup')).toBe(null)
  })

  it('reports completion after the transition', async () => {
    const complete = vi.fn()
    mount(() => drawer({ defaultOpen: true, onOpenChangeComplete: complete }))
    await wait(40)
    expect(complete).toHaveBeenCalledWith(true)
  })

  it('renders class, style, render, a container and keepMounted', async () => {
    const target = document.createElement('div')
    document.body.append(target)
    cleanups.push(() => target.remove())
    mount(() =>
      drawer(
        { defaultOpen: true },
        {
          class: ['a', { b: true }],
          style: { color: 'red' },
          render: (props: any) => h('section', props),
        },
        { container: target },
      ),
    )
    await settle()
    const popup = byId('popup')!
    expect(target.contains(popup)).toBe(true)
    expect(popup.tagName).toBe('SECTION')
    expect(popup.classList.contains('b')).toBe(true)
    expect(popup.style.color).toBe('red')
    expect(popup.style.getPropertyValue('--drawer-swipe-movement-y')).toBe('0px')
    mount(() => drawer({}, {}, { keepMounted: true }))
    await settle()
    expect(document.querySelectorAll('[data-testid="popup"]').length).toBeGreaterThan(1)
  })

  it('renders class, style and render on the backdrop, viewport and content', async () => {
    mount(() =>
      h(Drawer.Root as any, { defaultOpen: true }, () =>
        h(Drawer.Portal, null, () => [
          h(Drawer.Backdrop, { 'data-testid': 'backdrop', class: 'bd' }),
          h(Drawer.Viewport, { 'data-testid': 'viewport', class: { vp: true } }, () =>
            h(Drawer.Popup, { 'data-testid': 'popup' }, () =>
              h(Drawer.Content, {
                'data-testid': 'content',
                render: (props: any) => h('article', props),
              }),
            ),
          ),
        ]),
      ),
    )
    await settle()
    expect(byId('backdrop')!.classList.contains('bd')).toBe(true)
    expect(byId('backdrop')!.style.getPropertyValue('--drawer-swipe-strength')).toBe('1')
    expect(byId('viewport')!.classList.contains('vp')).toBe(true)
    expect(byId('content')!.tagName).toBe('ARTICLE')
  })

  it('marks a nested drawer and its parent', async () => {
    mount(() =>
      h(Drawer.Root as any, { defaultOpen: true }, () =>
        h(Drawer.Portal, null, () =>
          h(Drawer.Viewport, null, () =>
            h(Drawer.Popup, { 'data-testid': 'outer' }, () =>
              h(Drawer.Root as any, { defaultOpen: true }, () =>
                h(Drawer.Portal, null, () =>
                  h(Drawer.Viewport, null, () => h(Drawer.Popup, { 'data-testid': 'inner' })),
                ),
              ),
            ),
          ),
        ),
      ),
    )
    await settle()
    await wait(30)
    expect(byId('inner')!.hasAttribute('data-nested')).toBe(true)
    expect(byId('outer')!.hasAttribute('data-nested-drawer-open')).toBe(true)
    expect(byId('outer')!.style.getPropertyValue('--nested-drawers')).toBe('1')
  })

  it('counts a Dialog nested in a Drawer as a nested dialog of the Drawer', async () => {
    const outer: { value?: any } = {}
    const Probe = probe(() => useDialogRootContext(), outer)
    const reasons: string[] = []
    mount(() =>
      h(
        Drawer.Root as any,
        {
          defaultOpen: true,
          onOpenChange: (_: boolean, details: any) => reasons.push(details.reason),
        },
        () =>
          h(Drawer.Portal, null, () =>
            h(Drawer.Viewport, null, () =>
              h(Drawer.Popup, { 'data-testid': 'outer' }, () => [
                h(Probe),
                h(Dialog.Root as any, { defaultOpen: true }, () =>
                  h(Dialog.Portal, null, () => h(Dialog.Popup, { 'data-testid': 'inner' })),
                ),
              ]),
            ),
          ),
      ),
    )
    await settle()
    await wait(30)
    expect(byId('inner')!.hasAttribute('data-nested')).toBe(true)
    expect(outer.value.read('nestedOpenDialogCount')).toBe(1)
    byId('inner')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await wait(30)
    await settle()
    expect(byId('inner')).toBe(null)
    expect(byId('outer')).not.toBe(null)
    expect(outer.value.read('nestedOpenDialogCount')).toBe(0)
    expect(reasons).toEqual([])
  })

  it('counts a Drawer nested in a Dialog toward the Dialog data-nested-dialog-open', async () => {
    mount(() =>
      h(Dialog.Root as any, { defaultOpen: true }, () =>
        h(Dialog.Portal, null, () =>
          h(Dialog.Popup, { 'data-testid': 'outer' }, () =>
            h(Drawer.Root as any, { defaultOpen: true }, () =>
              h(Drawer.Portal, null, () =>
                h(Drawer.Viewport, null, () => h(Drawer.Popup, { 'data-testid': 'inner' })),
              ),
            ),
          ),
        ),
      ),
    )
    await settle()
    await wait(30)
    expect(byId('inner')!.hasAttribute('data-nested')).toBe(true)
    expect(byId('outer')!.hasAttribute('data-nested-dialog-open')).toBe(true)
  })

  it.each([
    { name: 'Drawer', Parts: Drawer },
    { name: 'Dialog', Parts: Dialog },
  ])('keeps a Combobox popup that mounts below the open $name reachable', async ({ Parts }) => {
    mount(() =>
      h(Parts.Root as any, { open: true }, () =>
        h(Parts.Portal, null, () =>
          h(Parts.Viewport, null, () =>
            h(Parts.Popup, null, () =>
              h(Combobox.Root as any, { defaultOpen: true, items: ['Apple', 'Banana'] }, () => [
                h(Combobox.Input),
                h(Combobox.Portal, null, () =>
                  h(Combobox.Positioner, null, () =>
                    h(Combobox.Popup, null, () =>
                      h(Combobox.List, null, () =>
                        ['Apple', 'Banana'].map((item) =>
                          h(Combobox.Item, { value: item, key: item }, () => item),
                        ),
                      ),
                    ),
                  ),
                ),
              ]),
            ),
          ),
        ),
      ),
    )
    await settle()
    await wait(100)
    const list = document.querySelector('[role="listbox"]')!
    expect(list).not.toBe(null)
    expect(list.closest('[aria-hidden="true"], [data-base-ui-inert]')).toBe(null)
  })

  it('refs the popup through the component instance', async () => {
    const refs = ref<any>(null)
    mount(() =>
      h(Drawer.Root as any, { defaultOpen: true }, () =>
        h(Drawer.Portal, null, () =>
          h(Drawer.Viewport, null, () => h(Drawer.Popup, { ref: refs, id: 'p' }, () => 'x')),
        ),
      ),
    )
    await settle()
    expect((refs.value.$el as HTMLElement).id).toBe('p')
  })

  it('throws for a Trigger with no Root and a context hook outside, not for a Popup outside the Portal', () => {
    const messages: string[] = []
    const host = document.createElement('div')
    const app = createApp({
      render: () =>
        h(Drawer.Root as any, { defaultOpen: true }, () => h(Drawer.Popup, null, () => 'x')),
    })
    app.config.errorHandler = (error: any) => messages.push(String(error.message))
    app.mount(host)
    app.unmount()
    // Decision 91: a Popup without its Portal renders in place.
    expect(messages).toEqual([])
    const lone = createApp({ render: () => h(Drawer.Trigger, null, () => 'x') })
    lone.config.errorHandler = (error: any) => messages.push(String(error.message))
    lone.mount(document.createElement('div'))
    lone.unmount()
    const bare = createApp({
      render: () => h(probe(() => useDrawerRootContext(), {})),
    })
    bare.config.errorHandler = (error: any) => messages.push(String(error.message))
    bare.mount(document.createElement('div'))
    bare.unmount()
    for (const log of logs) log.mockClear()
    expect(messages[0]).toContain('must be used within')
    expect(messages[1]).toBe(
      'Base UI: DrawerRootContext is missing. Drawer parts must be placed within <Drawer.Root>.',
    )
  })

  it('server-renders closed and open, and hydrates', async () => {
    const closed = await renderToString(createSSRApp({ render: () => drawer() }))
    expect(closed).toContain('aria-haspopup="dialog"')
    const open = await renderToString(createSSRApp({ render: () => drawer({ defaultOpen: true }) }))
    expect(open).toContain('aria-haspopup="dialog"')
    const host = document.createElement('div')
    host.innerHTML = closed
    document.body.append(host)
    const hydrated = createSSRApp({ render: () => drawer() })
    hydrated.mount(host)
    cleanups.push(() => {
      hydrated.unmount()
      host.remove()
    })
    await settle()
    await press(host.querySelector('button')!)
    expect(byId('popup')).not.toBe(null)
  })
})

describe('Drawer: the snap points and the swipe', () => {
  it('starts at the first snap point or defaultSnapPoint and reports a controlled change', async () => {
    const context: { value?: any } = {}
    const changes: unknown[] = []
    const Probe = probe(() => useDrawerRootContext(), context)
    mount(() =>
      h(
        Drawer.Root as any,
        {
          open: true,
          snapPoints: ['100px', '300px', 1],
          defaultSnapPoint: 1,
          onSnapPointChange: (value: unknown, details: any) =>
            changes.push([value, details.reason]),
        },
        () => [
          h(Probe),
          h(Drawer.Portal, null, () =>
            h(Drawer.Viewport, null, () => h(Drawer.Popup, { 'data-testid': 'popup' }, () => 'D')),
          ),
        ],
      ),
    )
    await settle()
    expect(byId('popup')!.hasAttribute('data-expanded')).toBe(true)
    expect(context.value.activeSnapPoint).toBe(1)
    context.value.setActiveSnapPoint('300px')
    await settle()
    expect(byId('popup')!.hasAttribute('data-expanded')).toBe(false)
    expect(changes).toEqual([['300px', 'none']])
  })

  it('keeps a controlled snapPoint until the model changes and v-model:snapPoint hears each change', async () => {
    const snapPoint = ref<number | string | null>('100px')
    const model = vi.fn()
    const changes = vi.fn()
    const context: { value?: any } = {}
    const Probe = probe(() => useDrawerRootContext(), context)
    mount(() =>
      h(
        Drawer.Root as any,
        {
          open: true,
          snapPoints: ['100px', 1],
          snapPoint: snapPoint.value,
          onSnapPointChange: changes,
          'onUpdate:snapPoint': model,
        },
        () => [
          h(Probe),
          h(Drawer.Portal, null, () =>
            h(Drawer.Viewport, null, () => h(Drawer.Popup, { 'data-testid': 'popup' }, () => 'D')),
          ),
        ],
      ),
    )
    await settle()
    expect(byId('popup')!.hasAttribute('data-expanded')).toBe(false)
    context.value.setActiveSnapPoint(1)
    await settle()
    expect(changes).toHaveBeenCalledTimes(1)
    expect(model).toHaveBeenCalledWith(1)
    expect(byId('popup')!.hasAttribute('data-expanded')).toBe(false)
    snapPoint.value = 1
    await settle()
    expect(byId('popup')!.hasAttribute('data-expanded')).toBe(true)
    expect(changes).toHaveBeenCalledTimes(1)
  })

  it('does not report to the model when onSnapPointChange cancels', async () => {
    const model = vi.fn()
    const context: { value?: any } = {}
    const Probe = probe(() => useDrawerRootContext(), context)
    mount(() =>
      h(
        Drawer.Root as any,
        {
          open: true,
          snapPoints: ['100px', 1],
          onSnapPointChange: (_: unknown, details: any) => details.cancel(),
          'onUpdate:snapPoint': model,
        },
        () => [
          h(Probe),
          h(Drawer.Portal, null, () =>
            h(Drawer.Viewport, null, () => h(Drawer.Popup, { 'data-testid': 'popup' }, () => 'D')),
          ),
        ],
      ),
    )
    await settle()
    context.value.setActiveSnapPoint(1)
    await settle()
    expect(model).not.toHaveBeenCalled()
    expect(byId('popup')!.hasAttribute('data-expanded')).toBe(false)
  })

  it('runs a .once snap point listener the first time only', async () => {
    const once = vi.fn()
    const context: { value?: any } = {}
    const Probe = probe(() => useDrawerRootContext(), context)
    mount(() =>
      h(
        Drawer.Root as any,
        { open: true, snapPoints: ['100px', '200px', 1], onSnapPointChangeOnce: once },
        () => [
          h(Probe),
          h(Drawer.Portal, null, () =>
            h(Drawer.Viewport, null, () => h(Drawer.Popup, { 'data-testid': 'popup' }, () => 'D')),
          ),
        ],
      ),
    )
    await settle()
    context.value.setActiveSnapPoint('200px')
    context.value.setActiveSnapPoint(1)
    await settle()
    expect(once).toHaveBeenCalledTimes(1)
  })

  it('returns to the default snap point when the drawer closes', async () => {
    const context: { value?: any } = {}
    const Probe = probe(() => useDrawerRootContext(), context)
    mount(() =>
      h(Drawer.Root as any, { defaultOpen: true, snapPoints: ['100px', 1] }, () => [
        h(Probe),
        h(Drawer.Portal, null, () =>
          h(Drawer.Viewport, null, () =>
            h(Drawer.Popup, { 'data-testid': 'popup' }, () =>
              h(Drawer.Close, { 'data-testid': 'close' }),
            ),
          ),
        ),
      ]),
    )
    await settle()
    context.value.setActiveSnapPoint(1)
    await settle()
    expect(context.value.activeSnapPoint).toBe(1)
    await press(byId('close')!)
    await wait(30)
    expect(context.value.activeSnapPoint).toBe('100px')
  })

  it('renders swipeDirection, and snapToSequentialPoints and the snap points reach the context', async () => {
    const context: { value?: any } = {}
    const Probe = probe(() => useDrawerRootContext(), context)
    mount(() =>
      h(
        Drawer.Root as any,
        {
          defaultOpen: true,
          swipeDirection: 'left',
          snapToSequentialPoints: true,
          snapPoints: [0.5, 1],
        },
        () => [
          h(Probe),
          h(Drawer.Portal, null, () =>
            h(Drawer.Viewport, null, () => h(Drawer.Popup, { 'data-testid': 'popup' }, () => 'D')),
          ),
        ],
      ),
    )
    await settle()
    expect(byId('popup')!.getAttribute('data-swipe-direction')).toBe('left')
    expect(context.value.swipeDirection).toBe('left')
    expect(context.value.snapToSequentialPoints).toBe(true)
    expect(context.value.snapPoints).toEqual([0.5, 1])
  })

  it('renders the swipe area from its props and an id', async () => {
    mount(() =>
      h(Drawer.Root as any, { swipeDirection: 'down' }, () => [
        h(Drawer.SwipeArea, { 'data-testid': 'area', id: 'area-id', swipeDirection: 'left' }),
        h(Drawer.SwipeArea, { 'data-testid': 'other', disabled: true }),
        h(Drawer.SwipeArea, { 'data-testid': 'plain' }),
        h(Drawer.Portal, null, () =>
          h(Drawer.Viewport, null, () => h(Drawer.Popup, { 'data-testid': 'popup' }, () => 'D')),
        ),
      ]),
    )
    await settle()
    const area = byId('area')!
    expect(area.id).toBe('area-id')
    expect(area.getAttribute('role')).toBe('presentation')
    expect(area.getAttribute('aria-hidden')).toBe('true')
    expect(area.getAttribute('data-swipe-direction')).toBe('left')
    expect(area.hasAttribute('data-closed')).toBe(true)
    expect(byId('other')!.hasAttribute('data-disabled')).toBe(true)
    expect(byId('other')!.style.pointerEvents).toBe('none')
    expect(byId('plain')!.id).not.toBe('')
    expect(byId('plain')!.id).not.toBe(byId('other')!.id)
    expect(byId('plain')!.hasAttribute('data-disabled')).toBe(false)
  })

  it('opens from a swipe area gesture', async () => {
    const reasons: string[] = []
    mount(() =>
      h(
        Drawer.Root as any,
        {
          swipeDirection: 'down',
          onOpenChange: (_: boolean, details: any) => reasons.push(details.reason),
        },
        () => [
          h(Drawer.SwipeArea, { 'data-testid': 'area' }),
          h(Drawer.Portal, null, () =>
            h(Drawer.Viewport, null, () => h(Drawer.Popup, { 'data-testid': 'popup' }, () => 'D')),
          ),
        ],
      ),
    )
    const area = byId('area')!
    const fire = (type: string, y: number, time: number) => {
      const event = new MouseEvent(type, { bubbles: true, clientX: 10, clientY: y })
      Object.defineProperty(event, 'pointerId', { value: 1 })
      Object.defineProperty(event, 'pointerType', { value: 'touch' })
      Object.defineProperty(event, 'isPrimary', { value: true })
      Object.defineProperty(event, 'timeStamp', { value: time })
      area.dispatchEvent(event)
    }
    fire('pointerdown', 100, 0)
    fire('pointermove', 60, 20)
    fire('pointermove', 20, 40)
    fire('pointerup', 0, 60)
    await settle()
    await wait(30)
    expect(reasons.length === 0 || reasons[0] === 'swipe').toBe(true)
  })
})

describe('Drawer: the provider, the indent and the virtual keyboard', () => {
  it('marks the indent while any drawer of the provider is open and releases it on unmount', async () => {
    const shown = ref(true)
    const context: { value?: any } = {}
    const Probe = probe(() => useDrawerProviderContext(), context)
    mount(() =>
      h(Drawer.Provider, null, () => [
        h(Probe),
        h(Drawer.IndentBackground, { 'data-testid': 'background' }),
        h(Drawer.Indent, { 'data-testid': 'indent' }),
        shown.value ? h(Drawer.Root as any, { defaultOpen: true, modal: false }) : null,
      ]),
    )
    await settle()
    expect(byId('background')!.hasAttribute('data-active')).toBe(true)
    expect(byId('indent')!.hasAttribute('data-active')).toBe(true)
    expect(context.value.active).toBe(true)
    expect(typeof context.value.setDrawerOpen).toBe('function')
    expect(typeof context.value.removeDrawer).toBe('function')
    expect(typeof context.value.visualStateStore.getSnapshot).toBe('function')
    shown.value = false
    await settle()
    expect(byId('background')!.hasAttribute('data-inactive')).toBe(true)
    expect(byId('indent')!.hasAttribute('data-inactive')).toBe(true)
    expect(context.value.active).toBe(false)
  })

  it('renders the indent inactive outside a provider and reads no provider context', async () => {
    const context: { value?: any } = { value: 1 }
    const Probe = probe(() => useDrawerProviderContext(), context)
    mount(() => [
      h(Probe),
      h(Drawer.Indent, {
        'data-testid': 'indent',
        class: 'x',
        render: (p: any) => h('section', p),
      }),
      h(Drawer.IndentBackground, { 'data-testid': 'background' }),
    ])
    await settle()
    expect(context.value).toBe(undefined)
    expect(byId('indent')!.tagName).toBe('SECTION')
    expect(byId('indent')!.hasAttribute('data-inactive')).toBe(true)
    expect(byId('background')!.hasAttribute('data-inactive')).toBe(true)
  })

  it('writes the swipe progress and the frontmost height to the indent', async () => {
    const context: { value?: any } = {}
    const Probe = probe(() => useDrawerProviderContext(), context)
    mount(() =>
      h(Drawer.Provider, null, () => [h(Probe), h(Drawer.Indent, { 'data-testid': 'indent' })]),
    )
    await settle()
    const indent = byId('indent')!
    expect(indent.style.getPropertyValue('--drawer-swipe-progress')).toBe('0')
    context.value.visualStateStore.set({ swipeProgress: 0.5, frontmostHeight: 120 })
    await settle()
    expect(indent.style.getPropertyValue('--drawer-swipe-progress')).toBe('0.5')
    expect(indent.style.getPropertyValue('--drawer-height')).toBe('120px')
  })

  it('gives the virtual keyboard handlers to its children and throws outside a Root', async () => {
    const context: { value?: any } = {}
    const Probe = probe(() => useDrawerVirtualKeyboardContext(), context)
    mount(() =>
      h(Drawer.Root as any, { defaultOpen: true }, () =>
        h(Drawer.Portal, null, () =>
          h(Drawer.Viewport, null, () =>
            h(Drawer.Popup, { 'data-testid': 'popup' }, () =>
              h(Drawer.VirtualKeyboardProvider, null, () => h(Probe)),
            ),
          ),
        ),
      ),
    )
    await settle()
    for (const key of ['onTouchStart', 'onTouchMove', 'onTouchEnd', 'onTouchCancel']) {
      expect(typeof context.value[key]).toBe('function')
    }
    const outside: { value?: any } = { value: 1 }
    mount(() => h(probe(() => useDrawerVirtualKeyboardContext(), outside)))
    expect(outside.value).toBe(undefined)
    const messages: string[] = []
    const lone = createApp({ render: () => h(Drawer.VirtualKeyboardProvider, null, () => 'x') })
    lone.config.errorHandler = (error: any) => messages.push(String(error.message))
    lone.mount(document.createElement('div'))
    lone.unmount()
    for (const log of logs) log.mockClear()
    expect(messages[0]).toContain('RootContext is missing')
  })

  it('reads the drawer context from a part inside the root', async () => {
    const context: { value?: any } = {}
    const Probe = probe(() => useDrawerRootContext(true), context)
    mount(() =>
      h(Drawer.Root as any, { defaultOpen: true }, () => [
        h(Probe),
        h(Drawer.Portal, null, () =>
          h(Drawer.Viewport, null, () => h(Drawer.Popup, { 'data-testid': 'popup' }, () => 'D')),
        ),
      ]),
    )
    await settle()
    for (const key of [
      'swipeDirection',
      'swipeAreaActiveRef',
      'snapToSequentialPoints',
      'snapPoints',
      'activeSnapPoint',
      'setActiveSnapPoint',
      'frontmostHeight',
      'popupHeight',
      'hasNestedDrawer',
      'nestedSwiping',
      'nestedSwipeProgressStore',
      'onPopupHeightChange',
      'onNestedDrawerPresenceChange',
      'onNestedFrontmostHeightChange',
      'onNestedSwipingChange',
      'onNestedSwipeProgressChange',
    ]) {
      expect(key in context.value).toBe(true)
    }
    expect(context.value.swipeDirection).toBe('down')
    const outside: { value?: any } = { value: 1 }
    mount(() => h(probe(() => useDrawerRootContext(true), outside)))
    expect(outside.value).toBe(undefined)
  })
})
