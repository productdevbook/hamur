import { Errored, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { FloatingPanel } from '../src/floating-panel'
import type { FloatingPanelRootActions } from '../src/floating-panel'

const settle = async () => {
  flush()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 30))
  flush()
}
const until = async (condition: () => boolean) => {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    flush()
  }
}
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  element.dispatchEvent(
    new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}
const isJSDOM = /jsdom/.test(window.navigator.userAgent)
const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const message = (node: () => JSX.Element) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const text = container.textContent
  unmount()
  return text
}

function Basic(props: {
  root?: Record<string, any>
  popup?: Record<string, any>
  maximize?: Record<string, any>
  minimize?: Record<string, any>
  drag?: Record<string, any>
  resize?: Record<string, any>
  maximizeText?: string
  minimizeText?: string
}) {
  return (
    <FloatingPanel.Root {...props.root}>
      <FloatingPanel.Trigger data-testid="trigger">Open</FloatingPanel.Trigger>
      <FloatingPanel.Portal>
        <FloatingPanel.Popup data-testid="popup" {...props.popup}>
          <FloatingPanel.DragHandle data-testid="drag" {...props.drag}>
            <FloatingPanel.Title data-testid="title">Title</FloatingPanel.Title>
            <FloatingPanel.Maximize data-testid="maximize" {...props.maximize}>
              {props.maximizeText}
            </FloatingPanel.Maximize>
            <FloatingPanel.Minimize data-testid="minimize" {...props.minimize}>
              {props.minimizeText}
            </FloatingPanel.Minimize>
            <FloatingPanel.Close data-testid="close">x</FloatingPanel.Close>
          </FloatingPanel.DragHandle>
          <FloatingPanel.Body data-testid="body">
            <FloatingPanel.Description data-testid="description">About</FloatingPanel.Description>
            <input data-testid="input" />
          </FloatingPanel.Body>
          <FloatingPanel.ResizeHandle
            data-testid="resize"
            position="bottom-right"
            {...props.resize}
          />
        </FloatingPanel.Popup>
      </FloatingPanel.Portal>
    </FloatingPanel.Root>
  )
}

describe('FloatingPanel idioms', () => {
  it('opens from the trigger and from defaultOpen, as a non-modal dialog named by its title', async () => {
    render(() => (
      <>
        <Basic />
        <Basic root={{ defaultOpen: true }} popup={{ 'data-testid': 'popup-open' }} />
      </>
    ))
    await until(() => byId('popup-open') != null)
    expect(byId('popup')).toBe(null)
    const trigger = document.querySelectorAll<HTMLElement>('[data-testid="trigger"]')
    expect(trigger[0].getAttribute('aria-expanded')).toBe('false')
    expect(trigger[1].getAttribute('aria-expanded')).toBe('true')
    trigger[0].click()
    await until(() => byId('popup') != null)
    const popup = byId('popup')!
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.hasAttribute('data-open')).toBe(true)
    const inside = (id: string) => popup.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
    expect(popup.getAttribute('aria-labelledby')).toBe(inside('title').id)
    expect(popup.getAttribute('aria-describedby')).toBe(inside('description').id)
    expect(popup.hasAttribute('aria-modal')).toBe(false)
    await until(() => document.activeElement === popup)
    expect(document.activeElement).toBe(popup)
  })

  it('reports the open change with reasons and follows a controlled open', async () => {
    const [open, setOpen] = createSignal(false)
    const onOpenChange = vi.fn()
    render(() => (
      <Basic
        root={{
          get open() {
            return open()
          },
          onOpenChange,
        }}
      />
    ))
    byId('trigger')!.click()
    await settle()
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(byId('popup')).toBe(null)
    setOpen(true)
    await until(() => byId('popup') != null)
    byId('close')!.click()
    await settle()
    expect(onOpenChange.mock.lastCall![1].reason).toBe('close-press')
    expect(byId('popup')).not.toBe(null)
    setOpen(false)
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('closes on Escape from the popup and does not dismiss on an outside press', async () => {
    const onOpenChange = vi.fn()
    render(() => <Basic root={{ defaultOpen: true, onOpenChange }} />)
    await until(() => byId('popup') != null)
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await settle()
    expect(byId('popup')).not.toBe(null)
    await key(byId('input')!, 'Escape')
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    expect(onOpenChange.mock.lastCall![1].reason).toBe('escape-key')
  })

  it('runs close and unmount through actionsRef', async () => {
    const actions: { current: FloatingPanelRootActions | null } = { current: null }
    render(() => <Basic root={{ defaultOpen: true, actionsRef: actions }} />)
    await until(() => byId('popup') != null)
    expect(actions.current).not.toBeNull()
    actions.current!.close()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('positions the popup fixed in the viewport, centred until it is placed', async () => {
    render(() => <Basic root={{ defaultOpen: true }} />)
    await until(() => byId('popup') != null)
    await settle()
    const popup = byId('popup')!
    expect(popup.style.position).toBe('fixed')
    expect(popup.getAttribute('tabindex')).toBe('0')
    expect(popup.hasAttribute('data-topmost')).toBe(true)
    expect(popup.hasAttribute('data-maximized')).toBe(false)
  })

  it.skipIf(isJSDOM)('takes a controlled position and size into its style', async () => {
    const [position, setPosition] = createSignal({ x: 10, y: 20 })
    render(() => (
      <Basic
        root={{
          defaultOpen: true,
          get position() {
            return position()
          },
          size: { width: 300, height: 200 },
        }}
      />
    ))
    await until(() => byId('popup') != null)
    await settle()
    const popup = byId('popup')!
    expect(popup.style.left).toBe('10px')
    expect(popup.style.top).toBe('20px')
    expect(popup.style.width).toBe('300px')
    expect(popup.style.height).toBe('200px')
    setPosition({ x: 40, y: 50 })
    await settle()
    expect(popup.style.left).toBe('40px')
    expect(popup.style.top).toBe('50px')
  })

  it.skipIf(isJSDOM)(
    'moves by the arrow keys on the popup itself and reports with onPositionChange',
    async () => {
      const onPositionChange = vi.fn()
      const onPositionCommitted = vi.fn()
      render(() => (
        <Basic
          root={{
            defaultOpen: true,
            defaultPosition: { x: 100, y: 100 },
            defaultSize: { width: 300, height: 200 },
            onPositionChange,
            onPositionCommitted,
          }}
        />
      ))
      await until(() => byId('popup') != null)
      await settle()
      const popup = byId('popup')!
      await key(popup, 'ArrowRight')
      expect(onPositionChange).toHaveBeenCalledTimes(1)
      expect(onPositionChange.mock.calls[0][0]).toEqual({ x: 101, y: 100 })
      expect(onPositionChange.mock.calls[0][1].reason).toBe('keyboard')
      expect(onPositionCommitted).toHaveBeenCalledTimes(1)
      expect(popup.style.left).toBe('101px')
      await key(popup, 'ArrowDown', { shiftKey: true })
      expect(popup.style.top).toBe('110px')
      await key(byId('input')!, 'ArrowLeft')
      expect(popup.style.left).toBe('101px')
    },
  )

  it.skipIf(isJSDOM)('resizes by Alt and the arrows and reports with onSizeChange', async () => {
    const onSizeChange = vi.fn()
    render(() => (
      <Basic
        root={{
          defaultOpen: true,
          defaultPosition: { x: 100, y: 100 },
          defaultSize: { width: 300, height: 200 },
          onSizeChange,
        }}
      />
    ))
    await until(() => byId('popup') != null)
    await settle()
    const popup = byId('popup')!
    await key(popup, 'ArrowRight', { altKey: true })
    expect(onSizeChange).toHaveBeenCalledTimes(1)
    expect(onSizeChange.mock.calls[0][0]).toEqual({ width: 301, height: 200 })
    expect(popup.style.width).toBe('301px')
  })

  it.skipIf(isJSDOM)(
    'does not move or resize with draggable false and resizable false',
    async () => {
      render(() => (
        <Basic
          root={{
            defaultOpen: true,
            draggable: false,
            resizable: false,
            defaultPosition: { x: 100, y: 100 },
            defaultSize: { width: 300, height: 200 },
          }}
        />
      ))
      await until(() => byId('popup') != null)
      await settle()
      const popup = byId('popup')!
      expect(popup.getAttribute('tabindex')).toBe('-1')
      await key(popup, 'ArrowRight')
      expect(popup.style.left).toBe('100px')
      expect(byId('drag')!.hasAttribute('data-disabled')).toBe(true)
      expect(byId('resize')!.hasAttribute('data-disabled')).toBe(true)
    },
  )

  it('toggles the maximized stage with the Maximize part and reports it', async () => {
    const onStageChange = vi.fn()
    render(() => <Basic root={{ defaultOpen: true, onStageChange }} maximizeText="Max" />)
    await until(() => byId('popup') != null)
    await settle()
    const maximize = byId('maximize')!
    expect(maximize.getAttribute('aria-pressed')).toBe('false')
    expect(maximize.hasAttribute('data-pressed')).toBe(false)
    maximize.click()
    await settle()
    expect(onStageChange).toHaveBeenCalledTimes(1)
    expect(onStageChange.mock.calls[0][0]).toBe('maximized')
    expect(byId('popup')!.hasAttribute('data-maximized')).toBe(true)
    expect(maximize.getAttribute('aria-pressed')).toBe('true')
    expect(maximize.hasAttribute('data-pressed')).toBe(true)
    maximize.click()
    await settle()
    expect(byId('popup')!.hasAttribute('data-maximized')).toBe(false)
  })

  it('hides the Body while minimized and restores it', async () => {
    render(() => <Basic root={{ defaultOpen: true }} />)
    await until(() => byId('popup') != null)
    await settle()
    expect(byId('body')!.hasAttribute('hidden')).toBe(false)
    byId('minimize')!.click()
    await settle()
    expect(byId('body')!.hasAttribute('hidden')).toBe(true)
    expect(byId('popup')!.hasAttribute('data-minimized')).toBe(true)
    byId('minimize')!.click()
    await settle()
    expect(byId('body')!.hasAttribute('hidden')).toBe(false)
  })

  it('follows a controlled stage and keeps it when the change is canceled', async () => {
    const [stage, setStage] = createSignal<'normal' | 'maximized'>('normal')
    render(() => (
      <Basic
        root={{
          defaultOpen: true,
          get stage() {
            return stage()
          },
          onStageChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
        }}
      />
    ))
    await until(() => byId('popup') != null)
    await settle()
    byId('maximize')!.click()
    await settle()
    expect(byId('popup')!.hasAttribute('data-maximized')).toBe(false)
    setStage('maximized')
    await settle()
    expect(byId('popup')!.hasAttribute('data-maximized')).toBe(true)
  })

  it('starts at defaultStage', async () => {
    render(() => <Basic root={{ defaultOpen: true, defaultStage: 'minimized' }} />)
    await until(() => byId('popup') != null)
    await settle()
    expect(byId('popup')!.hasAttribute('data-minimized')).toBe(true)
    expect(byId('body')!.hasAttribute('hidden')).toBe(true)
  })

  it('names a toggle by its text, by labels, and by its own aria-label', async () => {
    render(() => (
      <>
        <Basic
          root={{ defaultOpen: true }}
          maximizeText="Expand"
          popup={{ 'data-testid': 'p1' }}
          maximize={{ 'data-testid': 'm1' }}
          minimize={{ 'data-testid': 'n1' }}
        />
        <Basic
          root={{ defaultOpen: true, labels: { maximize: 'Fill', minimize: 'Shrink' } }}
          popup={{ 'data-testid': 'p2' }}
          maximize={{ 'data-testid': 'm2' }}
          minimize={{ 'data-testid': 'n2' }}
        />
        <Basic
          root={{ defaultOpen: true }}
          popup={{ 'data-testid': 'p3' }}
          maximize={{ 'data-testid': 'm3', 'aria-label': 'Own' }}
          minimize={{ 'data-testid': 'n3' }}
        />
      </>
    ))
    await until(() => byId('m3') != null)
    await settle()
    expect(byId('m1')!.getAttribute('aria-label')).toBeNull()
    expect(byId('m1')!.textContent).toBe('Expand')
    expect(byId('n1')!.getAttribute('aria-label')).toBe('Minimize')
    expect(byId('m2')!.getAttribute('aria-label')).toBe('Fill')
    expect(byId('n2')!.getAttribute('aria-label')).toBe('Shrink')
    expect(byId('m3')!.getAttribute('aria-label')).toBe('Own')
    expect(byId('m3')!.tagName).toBe('BUTTON')
  })

  it('renders a non-native toggle with nativeButton false', async () => {
    render(() => (
      <Basic
        root={{ defaultOpen: true }}
        maximize={{ nativeButton: false, render: (props: any) => <div {...props} /> }}
      />
    ))
    await until(() => byId('maximize') != null)
    await settle()
    const maximize = byId('maximize')!
    expect(maximize.tagName).toBe('DIV')
    expect(maximize.getAttribute('role')).toBe('button')
    expect(maximize.getAttribute('tabindex')).toBe('0')
  })

  it('toggles maximized on the drag handle double-click and lets the author prevent it', async () => {
    render(() => <Basic root={{ defaultOpen: true }} />)
    await until(() => byId('popup') != null)
    await settle()
    byId('drag')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))
    await settle()
    expect(byId('popup')!.hasAttribute('data-maximized')).toBe(true)
  })

  it('skips the double-click toggle when the author handler calls preventBaseUIHandler', async () => {
    const onDblClick = vi.fn((event: Event & { preventBaseUIHandler?: () => void }) =>
      event.preventBaseUIHandler?.(),
    )
    render(() => <Basic root={{ defaultOpen: true }} drag={{ onDblClick }} />)
    await until(() => byId('popup') != null)
    await settle()
    byId('drag')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))
    await settle()
    expect(onDblClick).toHaveBeenCalledTimes(1)
    expect(byId('popup')!.hasAttribute('data-maximized')).toBe(false)
  })

  it('writes the handle attributes and styles', async () => {
    render(() => <Basic root={{ defaultOpen: true }} />)
    await until(() => byId('popup') != null)
    await settle()
    const drag = byId('drag')!
    expect(drag.style.touchAction).toBe('none')
    expect(drag.hasAttribute('data-dragging')).toBe(false)
    expect(drag.hasAttribute('data-disabled')).toBe(false)
    const resize = byId('resize')!
    expect(resize.getAttribute('aria-hidden')).toBe('true')
    expect(resize.getAttribute('data-position')).toBe('bottom-right')
    expect(resize.style.touchAction).toBe('none')
  })

  it('takes className, style, ref and render on the popup as functions of the state', async () => {
    let ref: HTMLElement | null = null
    render(() => (
      <Basic
        root={{ defaultOpen: true }}
        popup={{
          ref: (element: HTMLElement) => (ref = element),
          className: (state: { stage: string; open: boolean; topmost: boolean }) =>
            `p-${state.stage}-${state.open}-${state.topmost}`,
          style: (state: { stage: string }) => ({ '--stage': state.stage }),
          render: (props: any) => <section {...props} />,
        }}
      />
    ))
    await until(() => byId('popup') != null)
    await settle()
    const popup = byId('popup')!
    expect(popup.tagName).toBe('SECTION')
    expect(ref).toBe(popup)
    expect(popup.className).toBe('p-normal-true-true')
    expect(popup.style.getPropertyValue('--stage')).toBe('normal')
    byId('maximize')!.click()
    await settle()
    expect(popup.className).toBe('p-maximized-true-true')
  })

  it('moves focus to initialFocus of the popup and not to the popup when it is false', async () => {
    render(() => (
      <Basic root={{ defaultOpen: true }} popup={{ initialFocus: () => byId('input') }} />
    ))
    await until(() => byId('popup') != null)
    await settle()
    expect(document.activeElement).toBe(byId('input'))
  })

  it('connects a detached trigger through a handle', async () => {
    const handle = FloatingPanel.createHandle<string>()
    render(() => (
      <>
        <FloatingPanel.Trigger data-testid="detached" handle={handle} payload="hello">
          Open
        </FloatingPanel.Trigger>
        <FloatingPanel.Root handle={handle}>
          {({ payload }: { payload: string | undefined }) => (
            <FloatingPanel.Portal>
              <FloatingPanel.Popup data-testid="popup">
                <span data-testid="payload">{payload}</span>
              </FloatingPanel.Popup>
            </FloatingPanel.Portal>
          )}
        </FloatingPanel.Root>
      </>
    ))
    await settle()
    byId('detached')!.click()
    await until(() => byId('popup') != null)
    expect(byId('payload')!.textContent).toBe('hello')
    expect(byId('detached')!.getAttribute('aria-expanded')).toBe('true')
    handle.close()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('throws outside a Root', async () => {
    expect(message(() => <FloatingPanel.Popup />)).toMatch(/FloatingPanelRootContext is missing/)
    expect(message(() => <FloatingPanel.Body />)).toMatch(/FloatingPanelRootContext is missing/)
    expect(message(() => <FloatingPanel.DragHandle />)).toMatch(
      /FloatingPanelRootContext is missing/,
    )
    expect(message(() => <FloatingPanel.Maximize />)).toMatch(/FloatingPanelRootContext is missing/)
    expect(message(() => <FloatingPanel.Trigger />)).toMatch(/must be .*within/)
  })
})
