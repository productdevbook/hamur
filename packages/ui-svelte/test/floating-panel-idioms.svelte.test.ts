import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import FloatingPanelAuditFixture from './fixtures/FloatingPanelAuditFixture.svelte'
import FloatingPanelHandleFixture from './fixtures/FloatingPanelHandleFixture.svelte'
import FloatingPanelOutsideFixture from './fixtures/FloatingPanelOutsideFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

class ActionsRef {
  current: Record<string, any> | null = null
}

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 30))
  await tick()
}

async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)

function mountFixture(component: any, props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state<Record<string, any>>({ ...props })
  apps.push(mount(component, { target: container, props: current }))
  flushSync()
  return {
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
  }
}

async function render(props: Record<string, any> = {}) {
  const view = mountFixture(FloatingPanelAuditFixture, props)
  await settle()
  return view
}

const open = { root: { defaultOpen: true } }
const key = (target: HTMLElement, name: string, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
const style = (name: string) => byId('popup')!.style.getPropertyValue(name).trim()

describe('FloatingPanel: open state', () => {
  it('opens from the Trigger with its reason and closes with Close', async () => {
    const onOpenChange = vi.fn()
    await render({ root: { onOpenChange } })
    const trigger = byId('trigger')!
    expect(byId('popup')).toBe(null)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    trigger.click()
    await until(() => byId('popup') != null)
    const popup = byId('popup')!
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    byId('close')!.click()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('close-press')
  })

  it('stays closed when onOpenChange cancels', async () => {
    const onOpenChange = vi.fn((_: boolean, details: any) => details.cancel())
    await render({ root: { onOpenChange } })
    byId('trigger')!.click()
    await settle()
    expect(onOpenChange).toHaveBeenCalled()
    expect(byId('popup')).toBe(null)
  })

  it('follows a controlled open', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ root: { open: false, onOpenChange } })
    byId('trigger')!.click()
    await settle()
    expect(byId('popup')).toBe(null)
    expect(onOpenChange).toHaveBeenCalledWith(true, expect.anything())
    await view.update({ root: { open: true, onOpenChange } })
    await until(() => byId('popup') != null)
    expect(byId('popup')).not.toBe(null)
    await view.update({ root: { open: false, onOpenChange } })
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('closes on Escape inside the Popup with the reason, and not for an Escape outside it', async () => {
    const onOpenChange = vi.fn()
    await render({ root: { defaultOpen: true, onOpenChange } })
    await until(() => byId('popup') != null)
    await settle()
    void key(byId('before')!, 'Escape')
    await settle()
    expect(byId('popup')).not.toBe(null)
    expect(onOpenChange).not.toHaveBeenCalled()
    void key(byId('popup')!, 'Escape')
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('escape-key')
  })

  it('does not dismiss on a press outside', async () => {
    await render(open)
    await until(() => byId('popup') != null)
    byId('after')!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    byId('after')!.click()
    await settle()
    expect(byId('popup')).not.toBe(null)
  })

  it('focuses the Popup when it opens and returns focus to the Trigger when it closes', async () => {
    await render()
    byId('trigger')!.focus()
    byId('trigger')!.click()
    await until(() => byId('popup') != null)
    await until(() => document.activeElement === byId('popup'))
    expect(document.activeElement).toBe(byId('popup'))
    byId('close')!.click()
    await until(() => byId('popup') == null)
    await until(() => document.activeElement === byId('trigger'))
    expect(document.activeElement).toBe(byId('trigger'))
  })

  it('gives actionsRef close and unmount', async () => {
    const actionsRef = new ActionsRef()
    await render({ root: { defaultOpen: true, actionsRef } })
    expect(typeof actionsRef.current!.close).toBe('function')
    expect(typeof actionsRef.current!.unmount).toBe('function')
    actionsRef.current!.close()
    await until(() => byId('popup') == null)
    expect(byId('popup')).toBe(null)
  })

  it('opens from a detached Trigger with a payload and through the handle', async () => {
    let handle: any
    mountFixture(FloatingPanelHandleFixture, { onHandle: (value: any) => (handle = value) })
    await settle()
    byId('trigger-a')!.click()
    await until(() => byId('popup') != null)
    expect(byId('payload')!.textContent).toBe('Alpha')
    byId('close')!.click()
    await until(() => byId('popup') == null)
    handle.open('b')
    await until(() => byId('popup') != null)
    expect(byId('payload')!.textContent).toBe('Beta')
    expect(handle.isOpen).toBe(true)
    handle.close()
    await until(() => byId('popup') == null)
    expect(handle.isOpen).toBe(false)
  })
})

describe('FloatingPanel: parts', () => {
  it('labels the Popup by the Title and describes it by the Description', async () => {
    await render(open)
    await until(() => byId('popup') != null)
    const popup = byId('popup')!
    expect(byId('title')!.tagName).toBe('H2')
    expect(popup.getAttribute('aria-labelledby')).toBe(byId('title')!.id)
    expect(popup.getAttribute('aria-describedby')).toBe(byId('description')!.id)
    expect(popup.getAttribute('tabindex')).toBe('0')
    expect(popup.hasAttribute('data-topmost')).toBe(true)
  })

  it('writes the geometry custom properties and the stack index', async () => {
    await render(open)
    await until(() => byId('popup') != null)
    await settle()
    for (const name of [
      '--panel-x',
      '--panel-y',
      '--panel-width',
      '--panel-height',
      '--panel-index',
    ]) {
      expect(style(name)).not.toBe('')
    }
  })

  it('renders the DragHandle, the Body and the ResizeHandles with their attributes', async () => {
    await render(open)
    await until(() => byId('popup') != null)
    const drag = byId('drag-handle')!
    expect(drag.style.touchAction).toBe('none')
    expect(drag.hasAttribute('data-disabled')).toBe(false)
    expect(byId('body')!.hasAttribute('hidden')).toBe(false)
    const handle = byId('resize-right')!
    expect(handle.getAttribute('aria-hidden')).toBe('true')
    expect(handle.getAttribute('data-position')).toBe('right')
    expect(byId('resize-corner')!.getAttribute('data-position')).toBe('bottom-right')
    expect(handle.hasAttribute('data-disabled')).toBe(false)
  })

  it('disables the handles when draggable and resizable are false', async () => {
    await render({ root: { defaultOpen: true, draggable: false, resizable: false } })
    await until(() => byId('popup') != null)
    expect(byId('drag-handle')!.hasAttribute('data-disabled')).toBe(true)
    expect(byId('resize-right')!.hasAttribute('data-disabled')).toBe(true)
  })
})

describe('FloatingPanel: stage', () => {
  it('names the toggles by their text or by labels, with the name never changing', async () => {
    await render({
      ...open,
      maximizeText: true,
      root: { defaultOpen: true, labels: { minimize: 'Shrink' } },
    })
    await until(() => byId('popup') != null)
    await settle()
    expect(byId('minimize')!.getAttribute('aria-label')).toBe('Shrink')
    expect(byId('minimize')!.getAttribute('aria-pressed')).toBe('false')
    expect(byId('maximize')!.hasAttribute('aria-label')).toBe(false)
    expect(byId('maximize')!.tagName).toBe('BUTTON')
    expect(byId('maximize')!.getAttribute('type')).toBe('button')
  })

  it('names an icon-only toggle Maximize by default', async () => {
    await render(open)
    await until(() => byId('popup') != null)
    await settle()
    expect(byId('maximize')!.getAttribute('aria-label')).toBe('Maximize')
  })

  it('maximizes and restores with the toggle, reporting the stage and a reason', async () => {
    const onStageChange = vi.fn()
    await render({ root: { defaultOpen: true, onStageChange } })
    await until(() => byId('popup') != null)
    byId('maximize')!.click()
    await settle()
    expect(onStageChange.mock.calls[0][0]).toBe('maximized')
    expect(typeof onStageChange.mock.calls[0][1].reason).toBe('string')
    expect(byId('popup')!.hasAttribute('data-maximized')).toBe(true)
    expect(byId('maximize')!.getAttribute('aria-pressed')).toBe('true')
    expect(byId('maximize')!.hasAttribute('data-pressed')).toBe(true)
    byId('maximize')!.click()
    await settle()
    expect(onStageChange.mock.calls[1][0]).toBe('normal')
    expect(byId('popup')!.hasAttribute('data-maximized')).toBe(false)
  })

  it('minimizes, hiding the Body', async () => {
    await render(open)
    await until(() => byId('popup') != null)
    byId('minimize')!.click()
    await settle()
    expect(byId('popup')!.hasAttribute('data-minimized')).toBe(true)
    expect(byId('body')!.hasAttribute('hidden')).toBe(true)
    expect(byId('minimize')!.getAttribute('aria-pressed')).toBe('true')
  })

  it('follows a controlled stage and keeps it when the parent does not write the change', async () => {
    const onStageChange = vi.fn()
    const view = await render({ root: { defaultOpen: true, stage: 'normal', onStageChange } })
    await until(() => byId('popup') != null)
    byId('maximize')!.click()
    await settle()
    expect(onStageChange).toHaveBeenCalledTimes(1)
    expect(byId('popup')!.hasAttribute('data-maximized')).toBe(false)
    await view.update({ root: { defaultOpen: true, stage: 'maximized', onStageChange } })
    expect(byId('popup')!.hasAttribute('data-maximized')).toBe(true)
  })

  it('starts from defaultStage', async () => {
    await render({ root: { defaultOpen: true, defaultStage: 'minimized' } })
    await until(() => byId('popup') != null)
    expect(byId('popup')!.hasAttribute('data-minimized')).toBe(true)
  })

  it('maximizes with a double-click on the DragHandle', async () => {
    await render(open)
    await until(() => byId('popup') != null)
    byId('drag-handle')!.dispatchEvent(
      new MouseEvent('dblclick', { bubbles: true, cancelable: true }),
    )
    await settle()
    expect(byId('popup')!.hasAttribute('data-maximized')).toBe(true)
  })

  it.each([{ spelling: 'ondblclick' }, { spelling: 'onDoubleClick' }])(
    'lets a $spelling handler skip the maximize with preventBaseUIHandler',
    async ({ spelling }) => {
      const handler = vi.fn((event: any) => event.preventBaseUIHandler())
      await render({ root: { defaultOpen: true }, dragHandle: { [spelling]: handler } })
      await until(() => byId('popup') != null)
      byId('drag-handle')!.dispatchEvent(
        new MouseEvent('dblclick', { bubbles: true, cancelable: true }),
      )
      await settle()
      expect(handler).toHaveBeenCalledTimes(1)
      expect(byId('popup')!.hasAttribute('data-maximized')).toBe(false)
    },
  )
})

describe('FloatingPanel: keys', () => {
  it('handles an arrow key on the Popup itself, with Alt too, and leaves a field alone', async () => {
    await render(open)
    await until(() => byId('popup') != null)
    await settle()
    expect(key(byId('popup')!, 'ArrowRight')).toBe(false)
    expect(key(byId('popup')!, 'ArrowRight', { altKey: true })).toBe(false)
    expect(key(byId('field')!, 'ArrowRight')).toBe(true)
  })

  it('leaves the arrow keys alone when it is neither draggable nor resizable', async () => {
    await render({ root: { defaultOpen: true, draggable: false, resizable: false } })
    await until(() => byId('popup') != null)
    expect(key(byId('popup')!, 'ArrowRight')).toBe(true)
  })

  it('runs the app keydown handler and keyup handler on the Popup', async () => {
    const onkeydown = vi.fn()
    const onkeyup = vi.fn()
    await render({ root: { defaultOpen: true }, popup: { onkeydown, onkeyup } })
    await until(() => byId('popup') != null)
    void key(byId('popup')!, 'ArrowRight')
    byId('popup')!.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight', bubbles: true }))
    await settle()
    expect(onkeydown).toHaveBeenCalledTimes(1)
    expect(onkeyup).toHaveBeenCalledTimes(1)
  })
})

describe('FloatingPanel: Svelte idioms', () => {
  it('binds ref on the Trigger, the Popup, the DragHandle, the Body, a toggle and a ResizeHandle', async () => {
    const refs: Record<string, any> = {}
    await render({ ...open, record: (next: Record<string, any>) => Object.assign(refs, next) })
    await until(() => byId('popup') != null)
    await settle()
    expect(refs.trigger).toBe(byId('trigger'))
    expect(refs.popup).toBe(byId('popup'))
    expect(refs.dragHandle).toBe(byId('drag-handle'))
    expect(refs.body).toBe(byId('body'))
    expect(refs.maximize).toBe(byId('maximize'))
    expect(refs.resizeHandle).toBe(byId('resize-right'))
  })

  it('passes class and style as values and as functions of the state', async () => {
    await render({
      root: { defaultOpen: true },
      popup: {
        class: (state: { stage: string; open: boolean }) => `${state.stage}-${state.open}`,
        style: (state: { stage: string }) => `--stage: ${state.stage}`,
      },
      dragHandle: { class: (state: { dragging: boolean }) => (state.dragging ? 'drag' : 'rest') },
      body: { style: { color: 'red' } },
      resizeHandle: { class: (state: { position: string }) => `at-${state.position}` },
      maximize: { class: (state: { pressed: boolean }) => (state.pressed ? 'on' : 'off') },
    })
    await until(() => byId('popup') != null)
    expect(byId('popup')!.className).toBe('normal-true')
    expect(style('--stage')).toBe('normal')
    expect(style('--panel-width')).not.toBe('')
    expect(byId('drag-handle')!.className).toBe('rest')
    expect(byId('body')!.style.color).toBe('red')
    expect(byId('resize-right')!.className).toBe('at-right')
    expect(byId('maximize')!.className).toBe('off')
    byId('maximize')!.click()
    await settle()
    expect(byId('popup')!.className).toBe('maximized-true')
    expect(byId('maximize')!.className).toBe('on')
  })

  it('renders the Popup through a render snippet with props and state', async () => {
    await render({ ...open, renderPopup: true })
    await until(() => byId('popup') != null)
    const popup = byId('popup')!
    expect(popup.tagName).toBe('SECTION')
    expect(popup.getAttribute('data-rendered-stage')).toBe('normal')
    expect(popup.getAttribute('data-rendered-dragging')).toBe('false')
    expect(popup.getAttribute('data-rendered-open')).toBe('true')
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(style('--panel-width')).not.toBe('')
  })

  it('passes attributes and handlers through to the elements', async () => {
    const onclick = vi.fn()
    await render({
      root: { defaultOpen: true },
      popup: { id: 'inspector', 'data-x': '1', onclick },
      body: { title: 'content' },
    })
    await until(() => byId('popup') != null)
    expect(byId('popup')!.id).toBe('inspector')
    expect(byId('popup')!.getAttribute('data-x')).toBe('1')
    expect(byId('body')!.title).toBe('content')
    byId('field')!.click()
    expect(onclick).toHaveBeenCalledTimes(1)
  })

  it('runs an attachment on the Popup', async () => {
    const attached: HTMLElement[] = []
    await render({ ...open, attach: (node: HTMLElement) => void attached.push(node) })
    await until(() => byId('popup') != null)
    expect(attached).toEqual([byId('popup')])
  })

  it.each([{ part: 'dragHandle' }, { part: 'maximize' }, { part: 'body' }])(
    'throws a named error for a $part outside a Root',
    ({ part }) => {
      const container = document.createElement('div')
      document.body.append(container)
      expect(() =>
        mount(FloatingPanelOutsideFixture, { target: container, props: { part } }),
      ).toThrow(/FloatingPanelRootContext is missing/)
      errors.splice(0)
    },
  )
})
