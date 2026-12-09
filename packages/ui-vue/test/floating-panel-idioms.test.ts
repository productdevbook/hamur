import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { configure, waitFor } from '@testing-library/dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FloatingPanel } from '../src/floating-panel'

configure({ asyncUtilTimeout: 4000 })

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

const quiet = () => {
  for (const log of logs)
    (log as { mockImplementation(fn: () => void): void }).mockImplementation(() => {})
}
const clearLogs = () => {
  for (const log of logs) (log as { mockClear(): void }).mockClear()
}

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

const settle = async () => {
  await nextTick()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 30))
  await nextTick()
}
const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const click = async (element: Element) => {
  ;(element as HTMLElement).click()
  await settle()
}
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}

const panel = (
  rootProps: Record<string, unknown> = {},
  popupProps: Record<string, unknown> = {},
  parts: Record<string, Record<string, unknown>> = {},
) =>
  h(
    FloatingPanel.Root,
    { defaultPosition: { x: 40, y: 30 }, defaultSize: { width: 320, height: 240 }, ...rootProps },
    () => [
      h(FloatingPanel.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
      h(FloatingPanel.Portal, null, () =>
        h(FloatingPanel.Popup, { 'data-testid': 'popup', ...popupProps }, () => [
          h(FloatingPanel.DragHandle, { 'data-testid': 'drag', ...parts.drag }, () => [
            h(FloatingPanel.Title, { 'data-testid': 'title' }, () => 'Panel'),
          ]),
          h(FloatingPanel.Description, { 'data-testid': 'description' }, () => 'About'),
          h(FloatingPanel.Maximize, { 'data-testid': 'maximize', ...parts.maximize }, () => 'Max'),
          h(FloatingPanel.Minimize, { 'data-testid': 'minimize', ...parts.minimize }, () =>
            h('svg', { 'aria-hidden': 'true' }),
          ),
          h(FloatingPanel.Body, { 'data-testid': 'body' }, () => 'Body'),
          h(FloatingPanel.ResizeHandle, {
            'data-testid': 'resize',
            position: 'bottom-right',
            ...parts.resize,
          }),
          h(FloatingPanel.Close, { 'data-testid': 'close' }, () => 'Close'),
        ]),
      ),
    ],
  )

const serverPanel = () => panel()

const open = async () => {
  await click(byId('trigger')!)
  await waitFor(() => expect(byId('popup')).not.toBeNull())
  await settle()
  return byId('popup')!
}

describe('FloatingPanel: the idioms of the FloatingPanel before the primitive', () => {
  it('opens from its Trigger as a dialog, placed at its position, and takes focus', async () => {
    mount(() => panel())
    expect(byId('popup')).toBeNull()
    expect(byId('trigger')!.tagName).toBe('BUTTON')
    const popup = await open()
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.hasAttribute('data-topmost')).toBe(true)
    expect(popup.hasAttribute('data-maximized')).toBe(false)
    expect(popup.hasAttribute('data-minimized')).toBe(false)
    expect(popup.getAttribute('tabindex')).toBe('0')
    expect(popup.getAttribute('aria-labelledby')).toBe(byId('title')!.id)
    expect(popup.getAttribute('aria-describedby')).toBe(byId('description')!.id)
    await waitFor(() => expect(document.activeElement).toBe(popup))
  })

  it('reports the open change with its reason, then update:open, and closes from Close and Escape', async () => {
    const calls: [boolean, string][] = []
    const model = vi.fn()
    mount(() =>
      panel({
        onOpenChange: (next: boolean, details: any) => calls.push([next, details.reason]),
        'onUpdate:open': model,
      }),
    )
    await open()
    await click(byId('close')!)
    await waitFor(() => expect(byId('popup')).toBeNull())
    await open()
    await key(byId('popup')!, 'Escape')
    await waitFor(() => expect(byId('popup')).toBeNull())
    expect(calls).toEqual([
      [true, 'trigger-press'],
      [false, 'close-press'],
      [true, 'trigger-press'],
      [false, 'escape-key'],
    ])
    expect(model.mock.calls).toEqual([[true], [false], [true], [false]])
  })

  it('does not close on a press outside', async () => {
    mount(() => panel())
    await open()
    document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await settle()
    expect(byId('popup')).not.toBeNull()
  })

  it('opens from a detached Trigger through a handle, with a payload', async () => {
    const handle = FloatingPanel.createHandle<string>()
    mount(() => [
      h(
        FloatingPanel.Trigger,
        { handle, id: 'detached', payload: 'p', 'data-testid': 'trigger' },
        () => 'Open',
      ),
      h(
        FloatingPanel.Root as any,
        { handle },
        {
          default: ({ payload }: any) =>
            h(FloatingPanel.Portal, null, () =>
              h(FloatingPanel.Popup, { 'data-testid': 'popup' }, () => `payload:${payload}`),
            ),
        },
      ),
    ])
    await settle()
    expect(byId('popup')).toBeNull()
    await click(byId('trigger')!)
    await waitFor(() => expect(byId('popup')).not.toBeNull())
    expect(byId('popup')!.textContent).toBe('payload:p')
    expect(handle.isOpen).toBe(true)
  })

  it('maximizes and minimizes, pressed and with the stage reported', async () => {
    const calls: [string, string][] = []
    const model = vi.fn()
    mount(() =>
      panel({
        onStageChange: (stage: string, details: any) => calls.push([stage, details.reason]),
        'onUpdate:stage': model,
      }),
    )
    const popup = await open()
    const maximize = byId('maximize')!
    const minimize = byId('minimize')!
    expect(maximize.getAttribute('aria-pressed')).toBe('false')
    expect(maximize.hasAttribute('data-pressed')).toBe(false)
    await click(maximize)
    expect(popup.hasAttribute('data-maximized')).toBe(true)
    expect(maximize.getAttribute('aria-pressed')).toBe('true')
    expect(maximize.hasAttribute('data-pressed')).toBe(true)
    expect(minimize.getAttribute('aria-pressed')).toBe('false')
    await click(maximize)
    expect(popup.hasAttribute('data-maximized')).toBe(false)
    await click(minimize)
    expect(popup.hasAttribute('data-minimized')).toBe(true)
    expect(minimize.getAttribute('aria-pressed')).toBe('true')
    expect(byId('body')!.hasAttribute('hidden')).toBe(true)
    await click(minimize)
    expect(popup.hasAttribute('data-minimized')).toBe(false)
    expect(byId('body')!.hasAttribute('hidden')).toBe(false)
    expect(calls.map(([stage]) => stage)).toEqual(['maximized', 'normal', 'minimized', 'normal'])
    expect(calls[0][1]).toBe('maximize-press')
    expect(calls[2][1]).toBe('minimize-press')
    expect(model.mock.calls).toEqual([['maximized'], ['normal'], ['minimized'], ['normal']])
  })

  it('keeps a controlled stage until the parent changes it', async () => {
    const stage = ref('normal')
    const model = vi.fn()
    mount(() => panel({ stage: stage.value, 'onUpdate:stage': model }))
    const popup = await open()
    await click(byId('maximize')!)
    expect(model.mock.calls).toEqual([['maximized']])
    expect(popup.hasAttribute('data-maximized')).toBe(false)
    stage.value = 'maximized'
    await settle()
    expect(popup.hasAttribute('data-maximized')).toBe(true)
  })

  it('names a toggle by its text, by labels, or by the author, and exposes rootRef', async () => {
    const toggle = ref<{ rootRef: { current: HTMLElement | null } } | null>(null)
    mount(() => panel({ labels: { minimize: 'Shrink' } }, {}, { maximize: { ref: toggle } }))
    await open()
    expect(byId('maximize')!.hasAttribute('aria-label')).toBe(false)
    expect(byId('minimize')!.getAttribute('aria-label')).toBe('Shrink')
    expect(toggle.value!.rootRef.current).toBe(byId('maximize'))
  })

  it('names a toggle by the author aria-label over labels', async () => {
    mount(() =>
      panel({ labels: { minimize: 'Shrink' } }, {}, { minimize: { 'aria-label': 'Own' } }),
    )
    await open()
    expect(byId('minimize')!.getAttribute('aria-label')).toBe('Own')
  })

  it('renders a toggle that is not a native button as a button role', async () => {
    mount(() => panel({}, {}, { maximize: { nativeButton: false, render: h('div') } }))
    await open()
    const maximize = byId('maximize')!
    expect(maximize.tagName).toBe('DIV')
    expect(maximize.getAttribute('role')).toBe('button')
    expect(maximize.getAttribute('tabindex')).toBe('0')
    await click(maximize)
    expect(byId('popup')!.hasAttribute('data-maximized')).toBe(true)
  })

  it('maximizes on a double-click of the DragHandle unless the author prevents it', async () => {
    mount(() =>
      panel(
        {},
        {},
        {
          drag: {
            onDblclick: (event: any) => {
              if ((event.target as HTMLElement).dataset.keep) event.preventBaseUIHandler()
            },
          },
        },
      ),
    )
    const popup = await open()
    const drag = byId('drag')!
    drag.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))
    await settle()
    expect(popup.hasAttribute('data-maximized')).toBe(true)
    drag.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))
    await settle()
    expect(popup.hasAttribute('data-maximized')).toBe(false)
    drag.dataset.keep = 'true'
    drag.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))
    await settle()
    expect(popup.hasAttribute('data-maximized')).toBe(false)
  })

  it('marks the DragHandle and the ResizeHandle with their state attributes', async () => {
    mount(() => panel({ draggable: false, resizable: false }))
    await open()
    const drag = byId('drag')!
    const resize = byId('resize')!
    expect(drag.hasAttribute('data-disabled')).toBe(true)
    expect(drag.hasAttribute('data-dragging')).toBe(false)
    expect(drag.style.touchAction).toBe('none')
    expect(resize.getAttribute('aria-hidden')).toBe('true')
    expect(resize.getAttribute('data-position')).toBe('bottom-right')
    expect(resize.hasAttribute('data-disabled')).toBe(true)
    expect(resize.hasAttribute('data-resizing')).toBe(false)
  })

  it('passes the state to the Popup className, style and render functions', async () => {
    mount(() =>
      panel(
        {},
        {
          className: (state: any) => `stage-${state.stage}-${state.topmost}-${state.dragging}`,
          style: (state: any) => ({ opacity: state.stage === 'normal' ? '1' : '0.5' }),
          render: (props: any, state: any) => h('section', { ...props, 'data-stage': state.stage }),
        },
      ),
    )
    const popup = await open()
    expect(popup.tagName).toBe('SECTION')
    expect(popup.className).toBe('stage-normal-true-false')
    expect(popup.style.opacity).toBe('1')
    expect(popup.getAttribute('data-stage')).toBe('normal')
    await click(byId('maximize')!)
    expect(popup.className).toBe('stage-maximized-true-false')
  })

  it('exposes the Popup element as $el', async () => {
    const instance = ref<{ $el: Element } | null>(null)
    mount(() => panel({}, { ref: instance }))
    const popup = await open()
    expect(instance.value!.$el).toBe(popup)
  })

  it('throws for a part outside a Root', () => {
    quiet()
    const container = document.createElement('div')
    const app = createApp({ render: () => h(FloatingPanel.DragHandle) })
    expect(() => app.mount(container)).toThrow(/FloatingPanelRootContext is missing/)
    clearLogs()
  })

  it('renders the Trigger on the server and hydrates with no mismatch', async () => {
    const render = serverPanel
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toMatch(/<button[^>]*aria-haspopup="dialog"/)
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    await settle()
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    expect(byId('trigger')!.getAttribute('aria-expanded')).toBe('false')
  })
})
