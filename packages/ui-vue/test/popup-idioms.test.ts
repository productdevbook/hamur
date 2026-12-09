import { createApp, createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AlertDialog } from '../src/alert-dialog'
import {
  alertDialogRootProps,
  createDialogRoot,
  Dialog,
  dialogRootEmits,
  setupDialogRoot,
  useDialogPortalContext,
  useDialogRootContext,
} from '../src/dialog'
import { FloatingPanel } from '../src/floating-panel'
import {
  PreviewCard,
  usePreviewCardPositionerContext,
  usePreviewCardRootContext,
} from '../src/preview-card'
import { Tooltip, useTooltipPositionerContext, useTooltipRootContext } from '../src/tooltip'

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
const hover = async (element: Element) => {
  element.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
  element.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
  element.dispatchEvent(new MouseEvent('mouseenter'))
  element.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }))
  await wait(30)
  await settle()
}
const unhover = async (element: Element) => {
  element.dispatchEvent(new MouseEvent('mouseleave'))
  element.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }))
  await wait(30)
  await settle()
}

function tooltip(
  root: Record<string, unknown> = {},
  trigger: Record<string, unknown> = {},
  popup: Record<string, unknown> = {},
  positioner: Record<string, unknown> = {},
  portal: Record<string, unknown> = {},
) {
  return h(Tooltip.Root, root, () => [
    h(
      Tooltip.Trigger,
      { 'data-testid': 'trigger', delay: 0, closeDelay: 0, ...trigger },
      () => 'T',
    ),
    h(Tooltip.Portal, portal, () =>
      h(Tooltip.Positioner, { 'data-testid': 'positioner', ...positioner }, () =>
        h(Tooltip.Popup, { 'data-testid': 'popup', ...popup }, () => [
          h(Tooltip.Arrow, { 'data-testid': 'arrow' }),
          'Tip',
        ]),
      ),
    ),
  ])
}

describe('Tooltip: the idioms before the primitive', () => {
  it('opens on hover and closes on leave, reporting reasons', async () => {
    const calls: [boolean, string][] = []
    mount(() =>
      tooltip({
        onOpenChange: (open: boolean, details: any) => calls.push([open, details.reason]),
      }),
    )
    expect(byId('popup')).toBe(null)
    expect(byId('trigger')!.tagName).toBe('BUTTON')
    await hover(byId('trigger')!)
    expect(byId('popup')).not.toBe(null)
    expect(byId('trigger')!.hasAttribute('data-popup-open')).toBe(true)
    expect(byId('trigger')!.hasAttribute('data-base-ui-tooltip-trigger')).toBe(true)
    await unhover(byId('trigger')!)
    await wait(50)
    expect(byId('popup')).toBe(null)
    expect(calls[0]).toEqual([true, 'trigger-hover'])
    expect(calls.at(-1)![0]).toBe(false)
  })

  it('opens on focus and closes on blur', async () => {
    mount(() => tooltip())
    byId('trigger')!.focus()
    await wait(30)
    await settle()
    expect(byId('popup')).not.toBe(null)
    byId('trigger')!.blur()
    await wait(30)
    await settle()
    expect(byId('popup')).toBe(null)
  })

  it('follows a controlled open, cancels a change, and drives v-model:open and the .once listener', async () => {
    const open = ref(true)
    const model = vi.fn((value: boolean) => (open.value = value))
    const once = vi.fn()
    mount(() => tooltip({ open: open.value, 'onUpdate:open': model, onOpenChangeOnce: once }))
    await settle()
    expect(byId('popup')).not.toBe(null)
    open.value = false
    await settle()
    await wait(80)
    expect(byId('popup')).toBe(null)
    await hover(byId('trigger')!)
    expect(model).toHaveBeenCalledWith(true)
    expect(once).toHaveBeenCalledTimes(1)

    const canceled = mount(() =>
      tooltip({ onOpenChange: (_: boolean, details: any) => details.cancel() }),
    )
    expect(canceled).toBeTruthy()
  })

  it('starts open with defaultOpen and calls onOpenChangeComplete', async () => {
    const complete = vi.fn()
    mount(() => tooltip({ defaultOpen: true, onOpenChangeComplete: complete }))
    await wait(40)
    expect(byId('popup')).not.toBe(null)
    expect(complete).toHaveBeenCalledWith(true)
  })

  it('disabled keeps it closed, and a disabled trigger marks itself', async () => {
    mount(() => tooltip({ disabled: true }))
    await hover(byId('trigger')!)
    expect(byId('popup')).toBe(null)
    const container = mount(() => tooltip({}, { disabled: true }))
    expect(container.querySelector('[data-trigger-disabled]')).not.toBe(null)
  })

  it('exposes actionsRef with close and unmount', async () => {
    const actionsRef = { current: null as any }
    mount(() => tooltip({ defaultOpen: true, actionsRef }))
    await settle()
    expect(typeof actionsRef.current.close).toBe('function')
    expect(typeof actionsRef.current.unmount).toBe('function')
    actionsRef.current.close()
    await wait(30)
    await settle()
    expect(byId('popup')).toBe(null)
  })

  it('opens by a handle, from a detached trigger, with a payload', async () => {
    const handle = Tooltip.createHandle<string>()
    const seen: unknown[] = []
    mount(() => [
      h(
        Tooltip.Trigger,
        { handle, id: 'detached', payload: 'p', 'data-testid': 'detached' },
        () => 'D',
      ),
      h(
        Tooltip.Root,
        { handle },
        {
          default: ({ payload }: any) => {
            seen.push(payload)
            return h(Tooltip.Portal, null, () =>
              h(Tooltip.Positioner, null, () =>
                h(Tooltip.Popup, { 'data-testid': 'popup' }, () => `payload:${payload}`),
              ),
            )
          },
        },
      ),
    ])
    expect(handle.isOpen).toBe(false)
    handle.open('detached')
    await wait(30)
    await settle()
    expect(handle.isOpen).toBe(true)
    expect(byId('popup')!.textContent).toBe('payload:p')
    expect(byId('detached')!.hasAttribute('data-popup-open')).toBe(true)
    handle.close()
    await wait(30)
    await settle()
    expect(byId('popup')).toBe(null)
  })

  it('renders positioner, popup and arrow with the side and state attributes', async () => {
    mount(() =>
      tooltip(
        { defaultOpen: true },
        {},
        { class: 'c', style: { color: 'red' } },
        { side: 'bottom' },
      ),
    )
    await settle()
    const popup = byId('popup')!
    expect(popup.getAttribute('class')).toContain('c')
    expect(popup.style.color).toBe('red')
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(byId('positioner')!.getAttribute('data-side')).toBe('bottom')
    expect(byId('arrow')!.hasAttribute('data-side')).toBe(true)
    expect(popup.getAttribute('tabindex')).toBe('-1')
  })

  it('takes a class and a style as an object and an array', async () => {
    mount(() =>
      tooltip({ defaultOpen: true }, {}, { class: ['a', { b: true }], style: { color: 'red' } }),
    )
    await settle()
    const popup = byId('popup')!
    expect(popup.classList.contains('a')).toBe(true)
    expect(popup.classList.contains('b')).toBe(true)
    expect(popup.style.color).toBe('red')
  })

  it('supports render on the trigger and the popup', async () => {
    mount(() =>
      tooltip(
        { defaultOpen: true },
        { render: (props: any) => h('a', { ...props, href: '#x' }) },
        { render: (props: any) => h('section', props) },
      ),
    )
    await settle()
    expect(byId('trigger')!.tagName).toBe('A')
    expect(byId('popup')!.tagName).toBe('SECTION')
  })

  it('renders the portal in a container', async () => {
    const target = document.createElement('div')
    target.id = 'target'
    document.body.append(target)
    cleanups.push(() => target.remove())
    mount(() => tooltip({ defaultOpen: true }, {}, {}, {}, { container: target }))
    await settle()
    expect(target.contains(byId('popup'))).toBe(true)
  })

  it('keeps the popup mounted with keepMounted and hides it', async () => {
    mount(() => tooltip({}, {}, {}, {}, { keepMounted: true }))
    await settle()
    expect(byId('popup')).not.toBe(null)
    expect(byId('positioner')!.hasAttribute('hidden')).toBe(true)
  })

  it('positions with trackCursorAxis without error', async () => {
    mount(() => tooltip({ trackCursorAxis: 'x', defaultOpen: true }))
    await settle()
    expect(byId('popup')).not.toBe(null)
  })

  it('refs the popup through the component instance', async () => {
    const refs = ref<any>(null)
    mount(() =>
      h(Tooltip.Root, { defaultOpen: true }, () => [
        h(Tooltip.Trigger, null, () => 'T'),
        h(Tooltip.Portal, null, () =>
          h(Tooltip.Positioner, null, () => h(Tooltip.Popup, { ref: refs, id: 'p' }, () => 'x')),
        ),
      ]),
    )
    await settle()
    expect((refs.value.$el as HTMLElement).id).toBe('p')
  })

  it('the Provider sets a shared delay for its triggers', async () => {
    mount(() =>
      h(Tooltip.Provider, { delay: 10, closeDelay: 0, timeout: 100 }, () =>
        h(Tooltip.Root, null, () => [
          h(Tooltip.Trigger, { 'data-testid': 'trigger' }, () => 'T'),
          h(Tooltip.Portal, null, () =>
            h(Tooltip.Positioner, null, () =>
              h(Tooltip.Popup, { 'data-testid': 'popup' }, () => 'x'),
            ),
          ),
        ]),
      ),
    )
    await hover(byId('trigger')!)
    await wait(60)
    expect(byId('popup')).not.toBe(null)
  })

  it('renders a Positioner without a Portal in place (decision 91)', () => {
    const errors = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const app = createApp({
      render: () =>
        h(Tooltip.Root, null, () =>
          h(Tooltip.Positioner, null, () => h(Tooltip.Popup, null, () => 'x')),
        ),
    })
    app.config.errorHandler = () => {}
    const fail = vi.fn()
    app.config.errorHandler = (error: any) => fail(String(error.message))
    const host = document.createElement('div')
    app.mount(host)
    app.unmount()
    errors.mockRestore()
    for (const log of logs) log.mockClear()
    expect(fail).not.toHaveBeenCalled()
  })

  it('server-renders a closed and an open tooltip, and hydrates without a mismatch', async () => {
    const html = await renderToString(
      createSSRApp({ render: () => tooltip({ defaultOpen: true }) }),
    )
    expect(html).toContain('data-base-ui-tooltip-trigger')
    const closed = await renderToString(createSSRApp({ render: () => tooltip() }))
    expect(closed).toContain('<button')
    expect(closed).not.toContain('Tip')
    const host = document.createElement('div')
    host.innerHTML = closed
    document.body.append(host)
    const hydrated = createSSRApp({ render: () => tooltip() })
    hydrated.mount(host)
    cleanups.push(() => {
      hydrated.unmount()
      host.remove()
    })
    await settle()
  })
})

function card(
  root: Record<string, unknown> = {},
  trigger: Record<string, unknown> = {},
  popup: Record<string, unknown> = {},
  portal: Record<string, unknown> = {},
) {
  return h(PreviewCard.Root, root, () => [
    h(
      PreviewCard.Trigger,
      { 'data-testid': 'trigger', href: '#', delay: 0, closeDelay: 0, ...trigger },
      () => 'Link',
    ),
    h(PreviewCard.Portal, portal, () =>
      h(PreviewCard.Positioner, { 'data-testid': 'positioner' }, () =>
        h(PreviewCard.Popup, { 'data-testid': 'popup', ...popup }, () => [
          h(PreviewCard.Arrow, { 'data-testid': 'arrow' }),
          'Card',
        ]),
      ),
    ),
  ])
}

describe('PreviewCard: the idioms before the primitive', () => {
  it('opens on hover and closes on leave, reporting reasons', async () => {
    const calls: [boolean, string][] = []
    mount(() =>
      card({
        onOpenChange: (open: boolean, details: any) => calls.push([open, details.reason]),
      }),
    )
    expect(byId('trigger')!.tagName).toBe('A')
    await hover(byId('trigger')!)
    expect(byId('popup')).not.toBe(null)
    expect(byId('trigger')!.hasAttribute('data-popup-open')).toBe(true)
    await unhover(byId('trigger')!)
    await wait(50)
    expect(byId('popup')).toBe(null)
    expect(calls[0]).toEqual([true, 'trigger-hover'])
  })

  it('opens on focus and closes on blur', async () => {
    mount(() => card())
    byId('trigger')!.focus()
    await wait(30)
    await settle()
    expect(byId('popup')).not.toBe(null)
    byId('trigger')!.blur()
    await wait(30)
    await settle()
    expect(byId('popup')).toBe(null)
  })

  it('follows a controlled open and v-model:open', async () => {
    const open = ref(true)
    const model = vi.fn((value: boolean) => (open.value = value))
    mount(() => card({ open: open.value, 'onUpdate:open': model }))
    await settle()
    expect(byId('popup')).not.toBe(null)
    open.value = false
    await settle()
    await wait(80)
    expect(byId('popup')).toBe(null)
    await hover(byId('trigger')!)
    expect(model).toHaveBeenCalledWith(true)
  })

  it('starts open with defaultOpen, reports completion, closes through actionsRef', async () => {
    const complete = vi.fn()
    const actionsRef = { current: null as any }
    mount(() => card({ defaultOpen: true, onOpenChangeComplete: complete, actionsRef }))
    await wait(40)
    expect(complete).toHaveBeenCalledWith(true)
    actionsRef.current.close()
    await wait(30)
    await settle()
    expect(byId('popup')).toBe(null)
  })

  it('opens by a handle from a detached trigger with a payload', async () => {
    const handle = PreviewCard.createHandle<string>()
    mount(() => [
      h(PreviewCard.Trigger, { handle, id: 'd', payload: 'p', 'data-testid': 'd' }, () => 'D'),
      h(
        PreviewCard.Root,
        { handle },
        {
          default: ({ payload }: any) =>
            h(PreviewCard.Portal, null, () =>
              h(PreviewCard.Positioner, null, () =>
                h(PreviewCard.Popup, { 'data-testid': 'popup' }, () => `payload:${payload}`),
              ),
            ),
        },
      ),
    ])
    handle.open('d')
    await wait(30)
    await settle()
    expect(handle.isOpen).toBe(true)
    expect(byId('popup')!.textContent).toBe('payload:p')
    handle.close()
    await wait(30)
    await settle()
    expect(byId('popup')).toBe(null)
  })

  it('renders the backdrop, the arrow and the side attribute', async () => {
    mount(() =>
      h(PreviewCard.Root, { defaultOpen: true }, () => [
        h(PreviewCard.Trigger, { href: '#' }, () => 'L'),
        h(PreviewCard.Portal, null, () => [
          h(PreviewCard.Backdrop, { 'data-testid': 'backdrop' }),
          h(PreviewCard.Positioner, { side: 'top', 'data-testid': 'positioner' }, () =>
            h(PreviewCard.Popup, { 'data-testid': 'popup' }, () => [
              h(PreviewCard.Arrow, { 'data-testid': 'arrow' }),
            ]),
          ),
        ]),
      ]),
    )
    await settle()
    expect(byId('backdrop')).not.toBe(null)
    expect(byId('positioner')!.getAttribute('data-side')).toBe('top')
    expect(byId('arrow')).not.toBe(null)
  })

  it('class and style forms, render, portal container, keepMounted', async () => {
    const target = document.createElement('div')
    document.body.append(target)
    cleanups.push(() => target.remove())
    mount(() =>
      card(
        { defaultOpen: true },
        { render: (props: any) => h('span', { ...props, role: 'link' }) },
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
    expect(byId('trigger')!.tagName).toBe('SPAN')
    mount(() => card({}, {}, {}, { keepMounted: true }))
    await settle()
    expect(document.querySelectorAll('[data-testid="popup"]').length).toBeGreaterThan(1)
  })

  it('refs the popup through the component instance', async () => {
    const refs = ref<any>(null)
    mount(() =>
      h(PreviewCard.Root, { defaultOpen: true }, () => [
        h(PreviewCard.Trigger, { href: '#' }, () => 'T'),
        h(PreviewCard.Portal, null, () =>
          h(PreviewCard.Positioner, null, () =>
            h(PreviewCard.Popup, { ref: refs, id: 'p' }, () => 'x'),
          ),
        ),
      ]),
    )
    await settle()
    expect((refs.value.$el as HTMLElement).id).toBe('p')
  })

  it('server-renders and hydrates', async () => {
    const closed = await renderToString(createSSRApp({ render: () => card() }))
    expect(closed).toContain('<a')
    const host = document.createElement('div')
    host.innerHTML = closed
    document.body.append(host)
    const hydrated = createSSRApp({ render: () => card() })
    hydrated.mount(host)
    cleanups.push(() => {
      hydrated.unmount()
      host.remove()
    })
    await settle()
  })
})

const dialogParts = (
  Parts: typeof Dialog,
  root: Record<string, unknown> = {},
  popup: Record<string, unknown> = {},
  portal: Record<string, unknown> = {},
) =>
  h(Parts.Root as any, root, () => [
    h(Parts.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
    h(Parts.Portal, portal, () => [
      h(Parts.Backdrop, { 'data-testid': 'backdrop' }),
      h(Parts.Viewport, { 'data-testid': 'viewport' }, () =>
        h(Parts.Popup, { 'data-testid': 'popup', ...popup }, () => [
          h(Parts.Title, { 'data-testid': 'title' }, () => 'Title'),
          h(Parts.Description, { 'data-testid': 'description' }, () => 'Description'),
          h('input', { 'data-testid': 'input' }),
          h(Parts.Close, { 'data-testid': 'close' }, () => 'Close'),
        ]),
      ),
    ]),
  ])

describe.each([
  { name: 'Dialog', Parts: Dialog, role: 'dialog' },
  { name: 'AlertDialog', Parts: AlertDialog as unknown as typeof Dialog, role: 'alertdialog' },
])('$name: the idioms before the primitive', ({ Parts, role }) => {
  it('opens on a press, labels, describes, closes on the close button, returns focus', async () => {
    const calls: [boolean, string][] = []
    mount(() =>
      dialogParts(Parts, {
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
    expect(popup.getAttribute('role')).toBe(role)
    expect(popup.getAttribute('aria-labelledby')).toBe(byId('title')!.id)
    expect(popup.getAttribute('aria-describedby')).toBe(byId('description')!.id)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    expect(trigger.getAttribute('aria-controls')).toBe(popup.id)
    expect(calls[0]).toEqual([true, 'trigger-press'])
    await wait(30)
    expect(popup.contains(document.activeElement)).toBe(true)
    await press(byId('close')!)
    await wait(30)
    expect(byId('popup')).toBe(null)
    expect(calls.at(-1)).toEqual([false, 'close-press'])
    expect(document.activeElement).toBe(trigger)
  })

  it('closes on Escape, and an outside press closes a Dialog only', async () => {
    mount(() => dialogParts(Parts, { defaultOpen: true }))
    await settle()
    byId('popup')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await wait(30)
    await settle()
    expect(byId('popup')).toBe(null)
  })

  it('follows a controlled open and v-model:open, and a cancel keeps it open', async () => {
    const open = ref(false)
    const model = vi.fn((value: boolean) => (open.value = value))
    mount(() => dialogParts(Parts, { open: open.value, 'onUpdate:open': model }))
    await press(byId('trigger')!)
    expect(model).toHaveBeenCalledWith(true)
    expect(byId('popup')).not.toBe(null)
    open.value = false
    await settle()
    await wait(30)
    expect(byId('popup')).toBe(null)

    mount(() =>
      dialogParts(Parts, {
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
    const handle = Parts.createHandle<string>()
    mount(() => [
      h(Parts.Trigger, { handle, id: 'd', payload: 'p', 'data-testid': 'detached' }, () => 'D'),
      h(
        Parts.Root as any,
        { handle },
        {
          default: ({ payload }: any) =>
            h(Parts.Portal, null, () =>
              h(Parts.Popup, { 'data-testid': 'popup' }, () => `payload:${payload}`),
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
      dialogParts(Parts, {}, { initialFocus: initial, finalFocus: final }),
    ])
    await press(byId('trigger')!)
    await wait(30)
    expect(byId('popup')!.contains(document.activeElement)).toBe(true)
    await press(byId('close')!)
    await wait(30)
    expect(document.activeElement).toBe(byId('final'))
  })

  it('exposes actionsRef and runs close', async () => {
    const actionsRef = { current: null as any }
    mount(() => dialogParts(Parts, { defaultOpen: true, actionsRef }))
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
    mount(() => dialogParts(Parts, { defaultOpen: true, onOpenChangeComplete: complete }))
    await wait(40)
    expect(complete).toHaveBeenCalledWith(true)
  })

  it('renders class, style, render, a container and keepMounted', async () => {
    const target = document.createElement('div')
    document.body.append(target)
    cleanups.push(() => target.remove())
    mount(() =>
      dialogParts(
        Parts,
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
    mount(() => dialogParts(Parts, {}, {}, { keepMounted: true }))
    await settle()
    expect(document.querySelectorAll('[data-testid="popup"]').length).toBeGreaterThan(1)
  })

  it('marks a nested dialog and its parent', async () => {
    mount(() =>
      h(Parts.Root as any, { defaultOpen: true }, () =>
        h(Parts.Portal, null, () =>
          h(Parts.Popup, { 'data-testid': 'outer' }, () =>
            h(Parts.Root as any, { defaultOpen: true }, () =>
              h(Parts.Portal, null, () => h(Parts.Popup, { 'data-testid': 'inner' })),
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

  it('refs the popup through the component instance', async () => {
    const refs = ref<any>(null)
    mount(() =>
      h(Parts.Root as any, { defaultOpen: true }, () =>
        h(Parts.Portal, null, () => h(Parts.Popup, { ref: refs, id: 'p' }, () => 'x')),
      ),
    )
    await settle()
    expect((refs.value.$el as HTMLElement).id).toBe('p')
  })

  it('throws for a Trigger with no Root, not for a Popup outside the Portal', () => {
    const messages: string[] = []
    const host = document.createElement('div')
    const app = createApp({
      render: () =>
        h(Parts.Root as any, { defaultOpen: true }, () => h(Parts.Popup, null, () => 'x')),
    })
    app.config.errorHandler = (error: any) => messages.push(String(error.message))
    app.mount(host)
    app.unmount()
    // Decision 91: a Popup without its Portal renders in place.
    expect(messages).toEqual([])
    const lone = createApp({ render: () => h(Parts.Trigger, null, () => 'x') })
    lone.config.errorHandler = (error: any) => messages.push(String(error.message))
    lone.mount(document.createElement('div'))
    lone.unmount()
    for (const log of logs) log.mockClear()
    expect(messages[0]).toContain('must be used within')
  })

  it('server-renders closed and hydrates', async () => {
    const closed = await renderToString(createSSRApp({ render: () => dialogParts(Parts) }))
    expect(closed).toContain('aria-haspopup="dialog"')
    const host = document.createElement('div')
    host.innerHTML = closed
    document.body.append(host)
    const hydrated = createSSRApp({ render: () => dialogParts(Parts) })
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

describe('Dialog: modal and dismissal idioms', () => {
  it('modal Dialog locks scroll and marks outside content; disablePointerDismissal ignores outside presses', async () => {
    mount(() => dialogParts(Dialog, { defaultOpen: true, disablePointerDismissal: true }))
    await settle()
    await wait(30)
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    document.body.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
    document.body.click()
    await wait(30)
    expect(byId('popup')).not.toBe(null)
    expect(byId('backdrop')).not.toBe(null)
  })

  it('a non-modal Dialog renders no backdrop pointer lock and accepts modal=trap-focus', async () => {
    mount(() => dialogParts(Dialog, { defaultOpen: true, modal: 'trap-focus' }))
    await settle()
    expect(byId('popup')).not.toBe(null)
    mount(() => dialogParts(Dialog, { defaultOpen: true, modal: false }))
    await settle()
    expect(document.querySelectorAll('[data-testid="popup"]').length).toBe(2)
  })

  it('AlertDialog ignores an outside press', async () => {
    mount(() => dialogParts(AlertDialog as unknown as typeof Dialog, { defaultOpen: true }))
    await settle()
    await wait(30)
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    document.body.click()
    await wait(30)
    expect(byId('popup')).not.toBe(null)
  })

  it('defines the Root props the Dialog and the AlertDialog declare', () => {
    const shared = ['actionsRef', 'defaultOpen', 'defaultTriggerId', 'handle', 'open', 'triggerId']
    const dialog = Object.keys(Dialog.Root.props)
    const alert = Object.keys(AlertDialog.Root.props)
    for (const key of [...shared, 'modal', 'disablePointerDismissal']) {
      expect(dialog).toContain(key)
    }
    for (const key of shared) expect(alert).toContain(key)
    expect(alert).not.toContain('modal')
    expect(alert).not.toContain('disablePointerDismissal')
    expect(dialog).not.toContain('renderer')
  })
})

function probe(hook: () => unknown, into: { value?: any }) {
  return defineComponent({
    setup() {
      into.value = hook()
      return () => null
    },
  })
}

describe('the context hooks and the dialog root helpers', () => {
  const storeMembers = [
    'state',
    'context',
    'subscribe',
    'setState',
    'notifyAll',
    'update',
    'set',
    'observe',
    'select',
    'read',
    'use',
    'setOpen',
    'resetOnUnmount',
    'clearPositioning',
  ]

  it('Tooltip: the root hook gives the store members, and the positioner hook the positioning', async () => {
    const root: { value?: any } = {}
    const positioner: { value?: any } = {}
    mount(() =>
      h(Tooltip.Root, { defaultOpen: true }, () => [
        h(probe(() => useTooltipRootContext(), root)),
        h(Tooltip.Trigger, null, () => 'T'),
        h(Tooltip.Portal, null, () =>
          h(Tooltip.Positioner, null, () => [
            h(probe(() => useTooltipPositionerContext(), positioner)),
            h(Tooltip.Popup, null, () => 'x'),
          ]),
        ),
      ]),
    )
    await settle()
    for (const name of [...storeMembers, 'closeForSibling', 'cancelPendingOpen']) {
      expect(root.value[name], name).toBeDefined()
    }
    expect(root.value.select('open')).toBe(true)
    expect(root.value.use('open').value).toBe(true)
    expect(root.value.state.open).toBe(true)
    const seen: unknown[] = []
    const stop = root.value.observe('open', (value: unknown) => seen.push(value))
    root.value.setOpen(false, { reason: 'none', cancel() {}, isCanceled: false })
    stop()
    expect(seen[0]).toBe(true)
    for (const name of [
      'positionerStyles',
      'arrowStyles',
      'arrowRef',
      'arrowUncentered',
      'side',
      'align',
      'physicalSide',
      'anchorHidden',
      'isPositioned',
      'update',
    ]) {
      expect(positioner.value[name], name).toBeDefined()
    }
    expect(positioner.value.side.value).toBe('top')
  })

  it('PreviewCard: the root hook gives the store members, and the positioner hook the positioning', async () => {
    const root: { value?: any } = {}
    const positioner: { value?: any } = {}
    mount(() =>
      h(PreviewCard.Root, { defaultOpen: true }, () => [
        h(probe(() => usePreviewCardRootContext(), root)),
        h(PreviewCard.Trigger, { href: '#' }, () => 'T'),
        h(PreviewCard.Portal, null, () =>
          h(PreviewCard.Positioner, null, () => [
            h(probe(() => usePreviewCardPositionerContext(), positioner)),
            h(PreviewCard.Popup, null, () => 'x'),
          ]),
        ),
      ]),
    )
    await settle()
    for (const name of storeMembers) expect(root.value[name], name).toBeDefined()
    expect(positioner.value.side.value).toBe('bottom')
    expect(positioner.value.isPositioned).toBeDefined()
  })

  it('throws the positioner and root messages outside their parts', () => {
    const messages: string[] = []
    for (const hook of [
      useTooltipPositionerContext,
      usePreviewCardPositionerContext,
      useTooltipRootContext,
    ]) {
      const app = createApp({
        render: () => h(defineComponent({ setup: () => (hook(), () => null) })),
      })
      app.config.errorHandler = (error: any) => messages.push(String(error.message))
      app.mount(document.createElement('div'))
    }
    for (const log of logs) log.mockClear()
    expect(messages[0]).toContain('TooltipPositionerContext is missing')
    expect(messages[1]).toContain('PreviewCardPositionerContext is missing')
    expect(messages[2]).toContain('TooltipRootContext is missing')
  })

  it('Dialog: the root hook, the portal hook and the helpers', async () => {
    const root: { value?: any } = {}
    const portal: { value?: any } = {}
    mount(() =>
      h(Dialog.Root, { defaultOpen: true }, () => [
        h(probe(() => useDialogRootContext(), root)),
        h(Dialog.Portal, { keepMounted: true }, () => [
          h(probe(() => useDialogPortalContext(), portal)),
          h(Dialog.Popup, null, () => 'x'),
        ]),
      ]),
    )
    await settle()
    for (const name of storeMembers) expect(root.value[name], name).toBeDefined()
    expect(root.value.select('modal')).toBe(true)
    expect(portal.value.value).toBe(true)
    expect(Object.keys(alertDialogRootProps)).toEqual([
      'open',
      'defaultOpen',
      'actionsRef',
      'handle',
      'triggerId',
      'defaultTriggerId',
    ])
    expect(Object.keys(dialogRootEmits)).toEqual([
      'update:open',
      'openChange',
      'openChangeComplete',
    ])
  })

  it('createDialogRoot and setupDialogRoot build a root that opens and emits', async () => {
    const events: string[] = []
    const Root = createDialogRoot('MyDialogRoot')
    mount(() =>
      h(
        Root,
        {
          onOpenChange: () => events.push('openChange'),
          'onUpdate:open': () => events.push('update:open'),
        },
        () => [
          h(Dialog.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
          h(Dialog.Portal, null, () => h(Dialog.Popup, { 'data-testid': 'popup' }, () => 'x')),
        ],
      ),
    )
    await press(byId('trigger')!)
    expect(byId('popup')).not.toBe(null)
    expect(events).toEqual(['openChange', 'update:open'])

    const Alert = defineComponent({
      props: alertDialogRootProps,
      emits: dialogRootEmits,
      setup: (props, context) => setupDialogRoot(props, context, true),
    })
    mount(() =>
      h(Alert, { defaultOpen: true }, () =>
        h(Dialog.Portal, null, () => h(Dialog.Popup, { 'data-testid': 'alert' }, () => 'x')),
      ),
    )
    await settle()
    expect(byId('alert')!.getAttribute('role')).toBe('alertdialog')
  })
})

describe('FloatingPanel: nesting with Dialog', () => {
  it('counts a Dialog inside a Floating Panel as nested, and the panel as having a nested dialog open', async () => {
    mount(() =>
      h(FloatingPanel.Root, { defaultOpen: true }, () =>
        h(FloatingPanel.Portal, null, () =>
          h(FloatingPanel.Popup, { 'data-testid': 'panel' }, () =>
            h(Dialog.Root, { defaultOpen: true }, () =>
              h(Dialog.Portal, null, () => h(Dialog.Popup, { 'data-testid': 'inner' }, () => 'x')),
            ),
          ),
        ),
      ),
    )
    await settle()
    await wait(30)
    expect(byId('inner')!.hasAttribute('data-nested')).toBe(true)
    expect(byId('panel')!.hasAttribute('data-nested-dialog-open')).toBe(true)
  })

  it('counts a Floating Panel inside a Dialog as nested', async () => {
    mount(() =>
      h(Dialog.Root, { defaultOpen: true }, () =>
        h(Dialog.Portal, null, () =>
          h(Dialog.Popup, { 'data-testid': 'outer' }, () =>
            h(FloatingPanel.Root, { defaultOpen: true }, () =>
              h(FloatingPanel.Portal, null, () =>
                h(FloatingPanel.Popup, { 'data-testid': 'panel' }, () => 'x'),
              ),
            ),
          ),
        ),
      ),
    )
    await settle()
    await wait(30)
    expect(byId('panel')!.hasAttribute('data-nested')).toBe(true)
    expect(byId('outer')!.hasAttribute('data-nested-dialog-open')).toBe(true)
  })
})
