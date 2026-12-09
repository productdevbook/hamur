import { createApp, createSSRApp, defineComponent, h, nextTick, ref, shallowRef } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Tour } from '../src/tour'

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

const RECT = { x: 100, y: 100, width: 120, height: 40 }
function stubRect(element: Element) {
  const box = {
    ...RECT,
    top: RECT.y,
    left: RECT.x,
    right: RECT.x + RECT.width,
    bottom: RECT.y + RECT.height,
    toJSON() {
      return this
    },
  }
  Object.defineProperty(element, 'getBoundingClientRect', { configurable: true, value: () => box })
  Object.defineProperty(element, 'getClientRects', { configurable: true, value: () => [box] })
}

function page() {
  const holder = document.createElement('div')
  for (const id of ['t1', 't2', 't3']) {
    const button = document.createElement('button')
    button.id = id
    button.textContent = id
    stubRect(button)
    holder.append(button)
  }
  document.body.append(holder)
  cleanups.push(() => holder.remove())
  return holder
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
  for (let index = 0; index < 4; index += 1) await nextTick()
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const press = async (element: Element) => {
  ;(element as HTMLElement).click()
  await settle()
}
const until = (check: () => unknown) =>
  vi.waitFor(() => expect(check()).toBeTruthy(), { timeout: 2000 })
const shown = (text: string) => until(() => byId('progress')?.textContent === text)

interface Data {
  title: string
}
const STEPS = [
  { id: 'one', target: '#t1', data: { title: 'Welcome' } },
  { id: 'two', target: '#t2', data: { title: 'Search' } },
  { id: 'three', target: '#t3', data: { title: 'Settings' } },
]

type Parts = Record<string, Record<string, unknown>>

function tour(root: Record<string, unknown> = {}, parts: Parts = {}, title = true): VNode {
  return h(Tour.Root, { steps: STEPS, ...root }, (args: { step: { data: Data } | null }) => [
    h(Tour.Trigger, { 'data-testid': 'trigger', ...parts.trigger }, () => 'Start'),
    h(Tour.Portal, { 'data-testid': 'portal', ...parts.portal }, () => [
      h(Tour.Backdrop, { 'data-testid': 'backdrop', ...parts.backdrop }),
      h(Tour.Spotlight, { 'data-testid': 'spotlight', ...parts.spotlight }),
      h(Tour.Positioner, { 'data-testid': 'positioner', ...parts.positioner }, () =>
        h(Tour.Popup, { 'data-testid': 'popup', ...parts.popup }, () => [
          h(Tour.Arrow, { 'data-testid': 'arrow', ...parts.arrow }),
          h(Tour.Progress, { 'data-testid': 'progress', ...parts.progress }),
          title
            ? h(Tour.Title, { 'data-testid': 'title', ...parts.title }, () => args.step?.data.title)
            : null,
          h(Tour.Description, { 'data-testid': 'description', ...parts.description }, () => 'Body'),
          h(Tour.Previous, { 'data-testid': 'previous', ...parts.previous }),
          h(Tour.Next, { 'data-testid': 'next', ...parts.next }),
          h(Tour.Skip, { 'data-testid': 'skip', ...parts.skip }),
          h(Tour.Close, { 'data-testid': 'close', ...parts.close }),
        ]),
      ),
    ]),
  ])
}

async function fails(render: () => VNode) {
  const container = document.createElement('div')
  const app = createApp({ render })
  let error: Error | undefined
  app.config.errorHandler = (caught) => {
    error = caught as Error
  }
  app.mount(container)
  await settle()
  app.unmount()
  for (const log of logs) log.mockClear()
  return error?.message
}

const duplicates = () =>
  logs
    .flatMap((log) => log.mock.calls)
    .map((call) => String(call[0]))
    .filter((message) => message.includes('duplicate step ids'))

const component = (props: Record<string, unknown>) => defineComponent({ render: () => tour(props) })

const start = async () => {
  await press(byId('trigger')!)
  await until(() => byId('popup'))
  await shown('1 of 3')
}

describe('Tour: the idioms before the primitive', () => {
  it('renders the Trigger alone while closed, as a button with the dialog popup attributes', async () => {
    page()
    const container = mount(() => tour())
    await settle()
    const trigger = byId('trigger')!
    expect(container.children).toHaveLength(1)
    expect(container.firstElementChild).toBe(trigger)
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('type')).toBe('button')
    expect(trigger.id).not.toBe('')
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
    expect(trigger.hasAttribute('data-popup-open')).toBe(false)
    expect(byId('popup')).toBe(null)
    expect(byId('portal')).toBe(null)
    expect(byId('backdrop')).toBe(null)
    expect(byId('positioner')).toBe(null)
  })

  it('opens at the first step on a press and renders every part with its attributes', async () => {
    page()
    mount(() => tour())
    await start()
    const trigger = byId('trigger')!
    const popup = byId('popup')!
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.tabIndex).toBe(-1)
    expect(popup.getAttribute('aria-labelledby')).toBe(byId('title')!.id)
    expect(popup.hasAttribute('aria-label')).toBe(false)
    expect(popup.getAttribute('aria-describedby')).toBe(byId('description')!.id)
    expect(popup.hasAttribute('data-first')).toBe(true)
    expect(popup.hasAttribute('data-last')).toBe(false)
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(byId('title')!.tagName).toBe('H2')
    expect(byId('title')!.textContent).toBe('Welcome')
    expect(byId('description')!.tagName).toBe('P')
    expect(byId('progress')!.tagName).toBe('SPAN')
    expect(byId('progress')!.hasAttribute('data-first')).toBe(true)
    expect(byId('backdrop')!.getAttribute('aria-hidden')).toBe('true')
    expect(byId('positioner')!.getAttribute('role')).toBe('presentation')
    expect(byId('positioner')!.contains(popup)).toBe(true)
    expect(byId('portal')!.contains(byId('backdrop'))).toBe(true)
    expect(byId('arrow')!.getAttribute('aria-hidden')).toBe('true')
    const previous = byId('previous') as HTMLButtonElement
    expect(previous.textContent).toBe('Previous')
    expect(previous.hasAttribute('data-disabled')).toBe(true)
    expect(previous.getAttribute('aria-disabled')).toBe('true')
    const next = byId('next') as HTMLButtonElement
    expect(next.textContent).toBe('Next')
    expect(next.hasAttribute('aria-disabled')).toBe(false)
    expect(next.hasAttribute('data-last')).toBe(false)
    expect(byId('skip')!.textContent).toBe('Skip tour')
    expect(byId('close')!.textContent).toBe('Close tour')
    expect(byId('skip')!.tagName).toBe('BUTTON')
  })

  it('names the Popup by its step while no Title is rendered', async () => {
    page()
    mount(() => tour({}, {}, false))
    await start()
    const popup = byId('popup')!
    expect(popup.hasAttribute('aria-labelledby')).toBe(false)
    expect(popup.getAttribute('aria-label')).toBe('Step 1 of 3')
  })

  it('moves with Next and Previous, marks the last step and finishes with Done', async () => {
    page()
    const changes: [string, string, number, number][] = []
    mount(() =>
      tour({
        onStepChange: (id: string, details: { reason: string; index: number; count: number }) =>
          changes.push([id, details.reason, details.index, details.count]),
      }),
    )
    await start()
    await press(byId('next')!)
    await shown('2 of 3')
    expect(byId('title')!.textContent).toBe('Search')
    expect(byId('popup')!.getAttribute('data-direction')).toBe('next')
    expect((byId('previous') as HTMLButtonElement).hasAttribute('data-disabled')).toBe(false)
    expect(byId('previous')!.hasAttribute('aria-disabled')).toBe(false)
    await press(byId('next')!)
    await shown('3 of 3')
    expect(byId('next')!.textContent).toBe('Done')
    expect(byId('next')!.hasAttribute('data-last')).toBe(true)
    expect(byId('popup')!.hasAttribute('data-last')).toBe(true)
    await press(byId('previous')!)
    await shown('2 of 3')
    expect(byId('popup')!.getAttribute('data-direction')).toBe('previous')
    expect(changes).toEqual([
      ['two', 'next-press', 1, 3],
      ['three', 'next-press', 2, 3],
      ['two', 'previous-press', 1, 3],
    ])
  })

  it('reports open changes with the reason, update:open after them, and closes on Skip, Close and Done', async () => {
    page()
    const calls: [boolean, string][] = []
    const models: boolean[] = []
    mount(() =>
      tour({
        onOpenChange: (open: boolean, details: { reason: string }) =>
          calls.push([open, details.reason]),
        'onUpdate:open': (open: boolean) => models.push(open),
      }),
    )
    await start()
    await press(byId('skip')!)
    await until(() => !byId('popup'))
    await press(byId('trigger')!)
    await until(() => byId('popup'))
    await press(byId('close')!)
    await until(() => !byId('popup'))
    await press(byId('trigger')!)
    await until(() => byId('popup'))
    await press(byId('next')!)
    await shown('2 of 3')
    await press(byId('next')!)
    await shown('3 of 3')
    await press(byId('next')!)
    await until(() => !byId('popup'))
    expect(calls).toEqual([
      [true, 'trigger-press'],
      [false, 'skip-press'],
      [true, 'trigger-press'],
      [false, 'close-press'],
      [true, 'trigger-press'],
      [false, 'complete'],
    ])
    expect(models).toEqual([true, false, true, false, true, false])
  })

  it('calls onOpenChangeComplete after opening and after closing', async () => {
    page()
    const complete = vi.fn()
    mount(() => tour({ onOpenChangeComplete: complete }))
    await start()
    await vi.waitFor(() => expect(complete).toHaveBeenCalledWith(true))
    await press(byId('close')!)
    await vi.waitFor(() => expect(complete).toHaveBeenCalledWith(false))
  })

  it('runs an .once listener the first time only', async () => {
    page()
    const once = vi.fn()
    const stepOnce = vi.fn()
    mount(() => tour({ onOpenChangeOnce: once, onStepChangeOnce: stepOnce }))
    await start()
    await press(byId('next')!)
    await shown('2 of 3')
    await press(byId('next')!)
    await shown('3 of 3')
    await press(byId('close')!)
    await until(() => !byId('popup'))
    expect(once).toHaveBeenCalledTimes(1)
    expect(stepOnce).toHaveBeenCalledTimes(1)
  })

  it('follows a controlled open and keeps it until the app applies the change (v-model:open)', async () => {
    page()
    const open = ref(false)
    const model = vi.fn()
    mount(() => tour({ open: open.value, 'onUpdate:open': model }))
    await settle()
    await press(byId('trigger')!)
    expect(model).toHaveBeenCalledWith(true)
    await wait(30)
    expect(byId('popup')).toBe(null)
    open.value = true
    await until(() => byId('popup'))
    await shown('1 of 3')
    await press(byId('close')!)
    expect(model).toHaveBeenLastCalledWith(false)
    await wait(30)
    expect(byId('popup')).not.toBe(null)
    open.value = false
    await until(() => !byId('popup'))
  })

  it('keeps the tour closed when onOpenChange cancels, and update:open is not called', async () => {
    page()
    const model = vi.fn()
    mount(() =>
      tour({
        onOpenChange: (_open: boolean, details: { cancel(): void }) => details.cancel(),
        'onUpdate:open': model,
      }),
    )
    await settle()
    await press(byId('trigger')!)
    await wait(30)
    expect(byId('popup')).toBe(null)
    expect(model).not.toHaveBeenCalled()
  })

  it('follows a controlled step and reports step changes with update:step (v-model:step)', async () => {
    page()
    const step = ref('two')
    const model = vi.fn()
    mount(() => tour({ defaultOpen: true, step: step.value, 'onUpdate:step': model }))
    await until(() => byId('popup'))
    await shown('2 of 3')
    await press(byId('next')!)
    expect(model).toHaveBeenCalledWith('three')
    await wait(30)
    expect(byId('progress')!.textContent).toBe('2 of 3')
    step.value = 'three'
    await shown('3 of 3')
    expect(byId('title')!.textContent).toBe('Settings')
  })

  it('starts at defaultStep, and at the step of the Trigger that opens it', async () => {
    page()
    mount(() => tour({ defaultOpen: true, defaultStep: 'three' }))
    await until(() => byId('popup'))
    await shown('3 of 3')
    cleanups.pop()!()
    cleanups.pop()!()
    page()
    mount(() => tour({}, { trigger: { step: 'two' } }))
    await settle()
    await press(byId('trigger')!)
    await until(() => byId('popup'))
    await shown('2 of 3')
  })

  it('calls the Root slot with the shown step, its position and whether the tour is open', async () => {
    page()
    const seen: unknown[] = []
    mount(() =>
      h(Tour.Root, { steps: STEPS }, (args: Record<string, unknown>) => {
        seen.push(args)
        return [
          h(Tour.Trigger, { 'data-testid': 'trigger' }, () => 'Start'),
          h(Tour.Portal, null, () =>
            h(Tour.Positioner, null, () =>
              h(Tour.Popup, null, () => h(Tour.Close, { 'data-testid': 'close' })),
            ),
          ),
        ]
      }),
    )
    await settle()
    expect(seen.at(-1)).toEqual({
      step: null,
      index: -1,
      count: 3,
      first: false,
      last: false,
      open: false,
    })
    await press(byId('trigger')!)
    await until(() => byId('close'))
    await until(() => (seen.at(-1) as { open: boolean }).open)
    const last = seen.at(-1) as { step: unknown; index: number; first: boolean }
    expect(last.step).toBe(STEPS[0])
    expect(last.index).toBe(0)
    expect(last.first).toBe(true)
    await press(byId('close')!)
    await until(() => !byId('close'))
    expect((seen.at(-1) as { step: unknown }).step).toBe(null)
    expect(
      seen.some(
        (args) =>
          (args as { open: boolean; step: unknown }).step && !(args as { open: boolean }).open,
      ),
    ).toBe(true)
  })

  it('acts through actionsRef: start, next, previous, goTo and close', async () => {
    page()
    const actionsRef: { current: Record<string, (...args: unknown[]) => void> | null } = {
      current: null,
    }
    mount(() => tour({ actionsRef }))
    await settle()
    expect(Object.keys(actionsRef.current!)).toHaveLength(6)
    expect(Object.keys(actionsRef.current!)).toEqual(
      expect.arrayContaining(['close', 'goTo', 'next', 'previous', 'start', 'unmount']),
    )
    actionsRef.current!.start('two')
    await until(() => byId('popup'))
    await shown('2 of 3')
    actionsRef.current!.next()
    await shown('3 of 3')
    actionsRef.current!.previous()
    await shown('2 of 3')
    actionsRef.current!.goTo('one')
    await shown('1 of 3')
    actionsRef.current!.close()
    await until(() => !byId('popup'))
  })

  it('replaces the texts with labels and with the parts slots', async () => {
    page()
    mount(() =>
      h(
        Tour.Root,
        { steps: STEPS, defaultOpen: true, labels: { next: 'Go', progress: '{current}/{total}' } },
        () =>
          h(Tour.Portal, null, () =>
            h(Tour.Positioner, null, () =>
              h(Tour.Popup, null, () => [
                h(Tour.Progress, { 'data-testid': 'progress' }),
                h(Tour.Next, { 'data-testid': 'next' }),
                h(Tour.Previous, { 'data-testid': 'previous' }, (state: { disabled: boolean }) =>
                  state.disabled ? 'No back' : 'Back',
                ),
                h(Tour.Skip, { 'data-testid': 'skip' }, () => 'Leave'),
                h(Tour.Close, { 'data-testid': 'close' }, () => 'x'),
                h(
                  Tour.Progress,
                  { 'data-testid': 'slotted' },
                  (state: { index: number; count: number }) => `${state.index + 1}:${state.count}`,
                ),
              ]),
            ),
          ),
      ),
    )
    await until(() => byId('popup') || byId('progress'))
    await until(() => byId('progress')?.textContent === '1/3')
    expect(byId('next')!.textContent).toBe('Go')
    expect(byId('previous')!.textContent).toBe('No back')
    expect(byId('skip')!.textContent).toBe('Leave')
    expect(byId('close')!.textContent).toBe('x')
    expect(byId('slotted')!.textContent).toBe('1:3')
  })

  it('gives every part its state in the slot, className, style and render', async () => {
    page()
    const slots: Record<string, unknown> = {}
    const take = (name: string) => (state: unknown) => {
      slots[name] = state
      return null
    }
    mount(() =>
      h(Tour.Root, { steps: STEPS, defaultOpen: true }, () => [
        h(Tour.Trigger, { 'data-testid': 'trigger' }, take('trigger')),
        h(Tour.Portal, null, () => [
          h(Tour.Backdrop, { 'data-testid': 'backdrop' }, take('backdrop')),
          h(Tour.Spotlight, { 'data-testid': 'spotlight' }, take('spotlight')),
          h(Tour.Positioner, { 'data-testid': 'positioner' }, take('positioner')),
        ]),
      ]),
    )
    await until(() => byId('backdrop'))
    await settle()
    const state = (name: string) => slots[name] as Record<string, unknown>
    expect(state('trigger')).toMatchObject({ open: true, disabled: false })
    expect(state('backdrop')).toMatchObject({ open: true, centered: false })
    expect(state('positioner')).toMatchObject({ open: true, centered: false })
  })

  it('applies className and style as strings and as functions of the state, and render as an element and a function', async () => {
    page()
    mount(() =>
      tour(
        { defaultOpen: true },
        {
          popup: {
            className: (state: { open: boolean }) => (state.open ? 'is-open' : 'is-closed'),
            style: { color: 'red' },
          },
          backdrop: {
            className: 'dim',
            style: (state: { open: boolean }) => ({ opacity: state.open ? '0.5' : '0' }),
          },
          next: { render: h('a', { 'data-kind': 'link' }), nativeButton: false },
          close: {
            render: (props: Record<string, unknown>, state: { disabled?: boolean }) =>
              h('span', { ...props, 'data-rendered': String(state !== undefined) }),
            nativeButton: false,
          },
        },
      ),
    )
    await until(() => byId('popup'))
    const popup = byId('popup')!
    expect(popup.className).toContain('is-open')
    expect(popup.style.color).toBe('red')
    expect(byId('backdrop')!.className).toBe('dim')
    expect(byId('backdrop')!.style.opacity).toBe('0.5')
    const next = byId('next')!
    expect(next.tagName).toBe('A')
    expect(next.getAttribute('data-kind')).toBe('link')
    expect(next.getAttribute('role')).toBe('button')
    expect(next.textContent).toBe('Next')
    const close = byId('close')!
    expect(close.tagName).toBe('SPAN')
    expect(close.getAttribute('data-rendered')).toBe('true')
    expect(close.getAttribute('role')).toBe('button')
    expect(close.textContent).toBe('Close tour')
  })

  it('focuses the element of a Vue ref given as a step initialFocus and as the Popup initialFocus', async () => {
    page()
    const input = shallowRef<HTMLElement | null>(null)
    const other = shallowRef<HTMLElement | null>(null)
    const withInput = (props: Record<string, unknown>, popup: Record<string, unknown> = {}) =>
      h(Tour.Root, { steps: [{ ...STEPS[0], ...props }, STEPS[1]], defaultOpen: true }, () =>
        h(Tour.Portal, null, () =>
          h(Tour.Positioner, null, () =>
            h(Tour.Popup, { 'data-testid': 'popup', ...popup }, () => [
              h('input', { 'data-testid': 'input', ref: input }),
              h('input', { 'data-testid': 'other', ref: other }),
              h(Tour.Next, { 'data-testid': 'next' }),
            ]),
          ),
        ),
      )
    mount(() => withInput({ initialFocus: input }))
    await until(() => byId('input'))
    await until(() => document.activeElement === byId('input'))
    cleanups.pop()!()
    mount(() => withInput({}, { initialFocus: other }))
    await until(() => byId('other'))
    await until(() => document.activeElement === byId('other'))
    cleanups.pop()!()
    mount(() => withInput({ initialFocus: input }, { initialFocus: other }))
    await until(() => byId('input'))
    await until(() => document.activeElement === byId('input'))
  })

  it('exposes the elements of the Trigger, Portal, Positioner and Popup as $el', async () => {
    page()
    const refs: Record<string, { $el: Element | null } | null> = {}
    const take = (name: string) => (value: unknown) => {
      refs[name] = value as { $el: Element | null }
    }
    mount(() =>
      h(Tour.Root, { steps: STEPS, defaultOpen: true }, () => [
        h(Tour.Trigger, { 'data-testid': 'trigger', ref: take('trigger') }),
        h(Tour.Portal, { 'data-testid': 'portal', ref: take('portal') }, () =>
          h(Tour.Positioner, { 'data-testid': 'positioner', ref: take('positioner') }, () =>
            h(Tour.Popup, { 'data-testid': 'popup', ref: take('popup') }),
          ),
        ),
      ]),
    )
    await until(() => byId('popup'))
    await settle()
    for (const name of ['trigger', 'portal', 'positioner', 'popup']) {
      expect(refs[name]?.$el).toBe(byId(name))
    }
  })

  it('keeps the Portal mounted while closed with keepMounted, and hides the Backdrop of a step with backdrop false', async () => {
    page()
    mount(() =>
      tour(
        { steps: [{ ...STEPS[0], backdrop: false }, STEPS[1], STEPS[2]], defaultOpen: true },
        {},
      ),
    )
    await until(() => byId('popup'))
    expect(byId('backdrop')).toBe(null)
    await press(byId('next')!)
    await shown('2 of 3')
    expect(byId('backdrop')).not.toBe(null)
  })

  it('renders a Portal with keepMounted while the tour is closed', async () => {
    page()
    mount(() => tour({}, { portal: { keepMounted: true } }))
    await settle()
    expect(byId('portal')).not.toBe(null)
    expect(byId('popup')!.hasAttribute('data-closed')).toBe(true)
    expect(byId('popup')!.hasAttribute('data-open')).toBe(false)
    expect(byId('trigger')!.hasAttribute('data-popup-open')).toBe(false)
  })

  it('centers a step whose target is missing with missingTarget center', async () => {
    page()
    const centered = [{ id: 'gone', target: '#missing', data: { title: 'Gone' } }, ...STEPS]
    mount(() =>
      tour({ steps: centered, defaultOpen: true, missingTarget: 'center', targetTimeout: 0 }),
    )
    await until(() => byId('popup'))
    await until(() => byId('popup')!.hasAttribute('data-centered'))
    expect(byId('arrow')).toBe(null)
    expect(byId('positioner')!.hasAttribute('data-centered')).toBe(true)
    expect(byId('backdrop')!.hasAttribute('data-centered')).toBe(true)
  })

  it('is controlled and opened from outside through a handle and a detached Trigger', async () => {
    page()
    const handle = Tour.createHandle()
    expect(handle.isOpen).toBe(false)
    mount(() => [
      h(Tour.Trigger, { handle, 'data-testid': 'outside', step: 'three' }, () => 'Outside'),
      h(Tour.Root, { steps: STEPS, handle }, () =>
        h(Tour.Portal, null, () =>
          h(Tour.Positioner, null, () =>
            h(Tour.Popup, { 'data-testid': 'popup' }, () => [
              h(Tour.Progress, { 'data-testid': 'progress' }),
              h(Tour.Close, { 'data-testid': 'close' }),
            ]),
          ),
        ),
      ),
    ])
    await settle()
    expect(byId('outside')!.getAttribute('aria-haspopup')).toBe('dialog')
    await press(byId('outside')!)
    await until(() => byId('popup'))
    await shown('3 of 3')
    expect(handle.isOpen).toBe(true)
    expect(byId('outside')!.hasAttribute('data-popup-open')).toBe(true)
    handle.close()
    await until(() => !byId('popup'))
    expect(handle.isOpen).toBe(false)
  })

  it('ignores a disabled Trigger', async () => {
    page()
    mount(() => tour({}, { trigger: { disabled: true } }))
    await settle()
    const trigger = byId('trigger') as HTMLButtonElement
    expect(trigger.disabled).toBe(true)
    expect(trigger.hasAttribute('data-disabled')).toBe(true)
    await press(trigger)
    await wait(30)
    expect(byId('popup')).toBe(null)
  })

  it('moves with the arrow keys and closes on Escape', async () => {
    page()
    mount(() => tour())
    await start()
    const popup = byId('popup')!
    popup.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await shown('2 of 3')
    popup.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    await shown('1 of 3')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await until(() => !byId('popup'))
  })

  it('describes the target with the Description and restores its attribute on close', async () => {
    const holder = page()
    mount(() => tour())
    await start()
    const target = holder.querySelector('#t1')!
    await until(() => target.getAttribute('aria-describedby') === byId('description')!.id)
    await press(byId('close')!)
    await until(() => !byId('popup'))
    expect(target.hasAttribute('aria-describedby')).toBe(false)
  })

  it('throws for a part outside a Root or its Positioner, and not for a Positioner without a Portal', async () => {
    expect(await fails(() => h(Tour.Popup))).toBe(
      'Base UI: TourRootContext is missing. Tour parts must be placed within <Tour.Root>.',
    )
    expect(await fails(() => h(Tour.Portal))).toBe(
      'Base UI: TourRootContext is missing. Tour parts must be placed within <Tour.Root>.',
    )
    expect(await fails(() => h(Tour.Trigger))).toBe(
      'Base UI: <Tour.Trigger> must be either used within a <Tour.Root> component or provided with a handle.',
    )
    // Decision 91: a Positioner without its Portal renders in place.
    expect(await fails(() => h(Tour.Root, { steps: STEPS }, () => h(Tour.Positioner)))).toBe(
      undefined,
    )
    expect(
      await fails(() =>
        h(Tour.Root, { steps: STEPS }, () =>
          h(Tour.Portal, { keepMounted: true }, () => h(Tour.Popup)),
        ),
      ),
    ).toBe(
      'Base UI: TourPositionerContext is missing. TourPositioner parts must be placed within <Tour.Positioner>.',
    )
  })

  it('logs the duplicate step ids once', async () => {
    page()
    mount(() => tour({ steps: [STEPS[0], STEPS[0]] }))
    await vi.waitFor(() => expect(duplicates()).toHaveLength(1))
    await wait(50)
    expect(duplicates()).toHaveLength(1)
    for (const log of logs) log.mockClear()
  })

  it('renders the Trigger on the server and hydrates it without a mismatch, open or not', async () => {
    page()
    for (const props of [{}, { defaultOpen: true }]) {
      const html = await renderToString(createSSRApp(component(props)))
      expect(html).toContain('aria-haspopup="dialog"')
      expect(html).not.toContain('role="dialog"')
      const container = document.createElement('div')
      container.innerHTML = html
      document.body.append(container)
      const app = createSSRApp(component(props))
      app.mount(container)
      await settle()
      app.unmount()
      container.remove()
    }
  })
})
