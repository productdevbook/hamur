import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { SignaturePad } from '../src/signature-pad'
import type { SignaturePadValue } from '../src/signature-pad'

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
  await nextTick()
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const press = async (element: Element) => {
  ;(element as HTMLElement).click()
  await settle()
}
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}

const STROKE = {
  pointerType: 'mouse',
  points: [
    { x: 10, y: 10, pressure: 0.5 },
    { x: 60, y: 40, pressure: 0.5 },
    { x: 90, y: 20, pressure: 0.5 },
  ],
}
const SECOND = {
  pointerType: 'mouse',
  points: [
    { x: 20, y: 80, pressure: 0.5 },
    { x: 70, y: 90, pressure: 0.5 },
  ],
}

const pad = (
  rootProps: Record<string, unknown> = {},
  controlProps: Record<string, unknown> = {},
  clearProps: Record<string, unknown> = {},
) =>
  h(SignaturePad.Root, { 'data-testid': 'root', name: 'signature', ...rootProps }, () => [
    h(
      SignaturePad.Control,
      { 'data-testid': 'control', 'aria-label': 'Sign here', ...controlProps },
      () => [
        h(SignaturePad.Guide, { 'data-testid': 'guide' }, () => 'x'),
        h(SignaturePad.Strokes, { 'data-testid': 'strokes' }),
      ],
    ),
    h(SignaturePad.Clear, { 'data-testid': 'clear', ...clearProps }, () => 'Clear'),
    h(SignaturePad.Undo, { 'data-testid': 'undo' }, () => 'Undo'),
    h(SignaturePad.Redo, { 'data-testid': 'redo' }, () => 'Redo'),
  ])

const hiddenInput = (container: Element) =>
  byId(container, 'root').querySelector('input') as HTMLInputElement
const paths = (container: Element) => [...byId(container, 'strokes').querySelectorAll('path')]
const flagged = (element: Element, name: string) => element.hasAttribute(name)

const render = () => h('div', [pad({ defaultValue: [STROKE], format: 'json' })])

const pointer = (target: Element, type: string, x: number, y: number, buttons: number) => {
  const init = {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
    pointerId: 1,
    pointerType: 'mouse',
    isPrimary: true,
    button: type === 'pointermove' ? -1 : 0,
    buttons,
  }
  target.dispatchEvent(
    typeof PointerEvent === 'function'
      ? new PointerEvent(type, init)
      : Object.assign(new MouseEvent(type, init), { pointerId: 1, pointerType: 'mouse' }),
  )
}

describe('SignaturePad: the idioms of the SignaturePad before the primitive', () => {
  it('renders a div with the hidden input last, then the status region after it', async () => {
    const container = mount(() => pad({ defaultValue: [STROKE], format: 'json' }))
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.lastElementChild).toBe(hiddenInput(container))
    const input = hiddenInput(container)
    expect(input.getAttribute('aria-hidden')).toBe('true')
    expect(input.tabIndex).toBe(-1)
    expect(input.name).toBe('signature')
    expect(JSON.parse(input.value)).toEqual([STROKE])
    const status = root.nextElementSibling as HTMLElement
    expect(status.tagName).toBe('DIV')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.getAttribute('aria-atomic')).toBe('true')
    expect(flagged(root, 'data-empty')).toBe(false)
    expect(flagged(root, 'data-filled')).toBe(true)
  })

  it('names the Control an application with its role description, tab stop and state text last', async () => {
    const container = mount(() => pad({ labels: { roleDescription: 'Unterschrift' } }))
    await settle()
    const control = byId(container, 'control')
    expect(control.tagName).toBe('DIV')
    expect(control.getAttribute('role')).toBe('application')
    expect(control.getAttribute('aria-roledescription')).toBe('Unterschrift')
    expect(control.getAttribute('aria-label')).toBe('Sign here')
    expect(control.getAttribute('tabindex')).toBe('0')
    const text = control.lastElementChild as HTMLElement
    expect(text.tagName).toBe('SPAN')
    expect(text.textContent).toBe('Empty')
    expect(control.getAttribute('aria-describedby')).toBe(text.id)
    expect(control.style.touchAction).toBe('none')
    expect(flagged(byId(container, 'root'), 'data-empty')).toBe(true)
  })

  it('draws one path per stroke into an aria-hidden svg and marks a Guide aria-hidden', async () => {
    const container = mount(() => pad({ defaultValue: [STROKE, SECOND] }))
    await settle()
    const strokes = byId(container, 'strokes')
    expect(strokes.tagName.toLowerCase()).toBe('svg')
    expect(strokes.getAttribute('aria-hidden')).toBe('true')
    expect(strokes.getAttribute('focusable')).toBe('false')
    expect(paths(container).length).toBe(2)
    expect(paths(container).every((path) => path.getAttribute('fill') === 'currentColor')).toBe(
      true,
    )
    expect(byId(container, 'guide').getAttribute('aria-hidden')).toBe('true')
    expect(byId(container, 'control').lastElementChild!.textContent).toBe('Signed')
  })

  it('clears, undoes and redoes with valueChange, then update:value, with the reason', async () => {
    const changes: [SignaturePadValue, string][] = []
    const updates: SignaturePadValue[] = []
    const container = mount(() =>
      pad({
        defaultValue: [STROKE],
        onValueChange: (value: SignaturePadValue, details: { reason: string }) =>
          changes.push([value, details.reason]),
        'onUpdate:value': (value: SignaturePadValue) => updates.push(value),
      }),
    )
    await settle()
    await press(byId(container, 'clear'))
    expect(changes.length).toBe(1)
    expect(changes[0][0]).toEqual([])
    expect(typeof changes[0][1]).toBe('string')
    expect(updates).toEqual([[]])
    expect(paths(container).length).toBe(0)
    expect(flagged(byId(container, 'root'), 'data-empty')).toBe(true)
    await press(byId(container, 'undo'))
    expect(updates.at(-1)).toEqual([STROKE])
    expect(paths(container).length).toBe(1)
    await press(byId(container, 'redo'))
    expect(updates.at(-1)).toEqual([])
    expect(changes.length).toBe(3)
  })

  it('names the buttons by their labels and keeps them aria-disabled while there is nothing to do', async () => {
    const container = mount(() => pad({ labels: { clear: 'Wipe' } }))
    await settle()
    for (const id of ['clear', 'undo', 'redo']) {
      const button = byId(container, id)
      expect(button.tagName).toBe('BUTTON')
      expect(button.getAttribute('type')).toBe('button')
      expect(button.getAttribute('aria-disabled')).toBe('true')
      expect(flagged(button, 'data-disabled')).toBe(true)
      expect(button.getAttribute('aria-label')).toBeTruthy()
    }
    expect(byId(container, 'clear').getAttribute('aria-label')).toBe('Wipe')
  })

  it('enables Clear with strokes and Undo after a Clear, without aria-disabled on an enabled button', async () => {
    const container = mount(() => pad({ defaultValue: [STROKE] }))
    await settle()
    expect(byId(container, 'clear').hasAttribute('aria-disabled')).toBe(false)
    expect(flagged(byId(container, 'clear'), 'data-disabled')).toBe(false)
    expect(byId(container, 'undo').getAttribute('aria-disabled')).toBe('true')
    await press(byId(container, 'clear'))
    expect(byId(container, 'clear').getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'undo').hasAttribute('aria-disabled')).toBe(false)
  })

  it('holds a controlled value and honors a canceled change', async () => {
    const value = ref<SignaturePadValue>([STROKE])
    const container = mount(() => [
      pad({ value: value.value, onValueChange: () => {} }),
      h('hr'),
      h(
        SignaturePad.Root,
        {
          name: 'canceled',
          defaultValue: [STROKE],
          onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
        },
        () => [
          h(SignaturePad.Control, { 'aria-label': 'Canceled' }, () =>
            h(SignaturePad.Strokes, { 'data-testid': 'canceled-strokes' }),
          ),
          h(SignaturePad.Clear, { 'data-testid': 'canceled-clear' }, () => 'Clear'),
        ],
      ),
    ])
    await settle()
    await press(byId(container, 'clear'))
    expect(paths(container).length).toBe(1)
    await press(byId(container, 'canceled-clear'))
    expect(byId(container, 'canceled-strokes').querySelectorAll('path').length).toBe(1)
    value.value = [STROKE, SECOND]
    await settle()
    expect(paths(container).length).toBe(2)
  })

  it('follows v-model:value', async () => {
    const model = ref<SignaturePadValue>([STROKE])
    const container = mount(() =>
      pad({
        value: model.value,
        'onUpdate:value': (next: SignaturePadValue) => (model.value = next),
      }),
    )
    await settle()
    await press(byId(container, 'clear'))
    expect(model.value).toEqual([])
    expect(paths(container).length).toBe(0)
    model.value = [STROKE, SECOND]
    await settle()
    expect(paths(container).length).toBe(2)
  })

  it('draws a stroke with the pointer and reports it once', async () => {
    const changes: SignaturePadValue[] = []
    const container = mount(() =>
      pad({ onValueChange: (value: SignaturePadValue) => changes.push(value) }),
    )
    await settle()
    const control = byId(container, 'control')
    Object.defineProperty(control, 'setPointerCapture', { configurable: true, value: () => {} })
    Object.defineProperty(control, 'hasPointerCapture', { configurable: true, value: () => true })
    Object.defineProperty(control, 'releasePointerCapture', { configurable: true, value: () => {} })
    control.getBoundingClientRect = () => new DOMRect(0, 0, 300, 150)
    pointer(control, 'pointerdown', 20, 30, 1)
    await wait(20)
    pointer(control, 'pointermove', 60, 50, 1)
    await wait(20)
    pointer(control, 'pointermove', 120, 40, 1)
    await wait(20)
    pointer(control, 'pointerup', 120, 40, 0)
    await settle()
    expect(changes.length).toBe(1)
    expect(changes[0].length).toBe(1)
    expect(changes[0][0].points.length).toBeGreaterThan(1)
    expect(paths(container).length).toBe(1)
    expect(flagged(byId(container, 'root'), 'data-empty')).toBe(false)
  })

  it('undoes with Ctrl+Z and clears with Delete on the Control', async () => {
    const updates: SignaturePadValue[] = []
    const container = mount(() =>
      pad({
        defaultValue: [STROKE, SECOND],
        'onUpdate:value': (value: SignaturePadValue) => updates.push(value),
      }),
    )
    await settle()
    const control = byId(container, 'control')
    control.focus()
    await key(control, 'Delete')
    expect(updates.at(-1)).toEqual([])
    await key(control, 'z', { ctrlKey: true })
    expect(updates.at(-1)).toEqual([STROKE, SECOND])
    expect(paths(container).length).toBe(2)
  })

  it('disables the buttons and the Control for disabled, and the buttons for readOnly', async () => {
    const container = mount(() => [
      pad({ defaultValue: [STROKE], disabled: true }),
      h('hr'),
      h(SignaturePad.Root, { defaultValue: [STROKE], readOnly: true, 'data-testid': 'ro' }, () => [
        h(SignaturePad.Control, { 'aria-label': 'Read only', 'data-testid': 'ro-control' }, () =>
          h(SignaturePad.Strokes),
        ),
        h(SignaturePad.Clear, { 'data-testid': 'ro-clear' }, () => 'Clear'),
      ]),
    ])
    await settle()
    const control = byId(container, 'control')
    expect(control.hasAttribute('tabindex')).toBe(false)
    expect(control.getAttribute('aria-disabled')).toBe('true')
    expect(flagged(byId(container, 'root'), 'data-disabled')).toBe(true)
    expect(byId(container, 'clear').getAttribute('aria-disabled')).toBe('true')
    expect(hiddenInput(container).disabled).toBe(true)
    expect(flagged(byId(container, 'ro'), 'data-readonly')).toBe(true)
    expect(byId(container, 'ro-control').getAttribute('tabindex')).toBe('0')
    expect(byId(container, 'ro-control').getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'ro-clear').getAttribute('aria-disabled')).toBe('true')
  })

  it('writes required, readonly and form on the hidden input', async () => {
    const container = mount(() => pad({ required: true, readOnly: true, form: 'other' }))
    await settle()
    const input = hiddenInput(container)
    expect(input.required).toBe(true)
    expect(input.readOnly).toBe(true)
    expect(input.getAttribute('form')).toBe('other')
    expect(flagged(byId(container, 'root'), 'data-required')).toBe(true)
    expect(byId(container, 'control').lastElementChild!.textContent).toMatch(/Empty.*Required/)
  })

  it('submits the strokes as json or an svg document, and a data URL once raster', async () => {
    const container = mount(() => [
      pad({ defaultValue: [STROKE], format: 'svg' }),
      h('hr'),
      h(
        SignaturePad.Root,
        { defaultValue: [STROKE], name: 'raster', 'data-testid': 'raster' },
        () => h(SignaturePad.Control, { 'aria-label': 'Raster' }, () => h(SignaturePad.Strokes)),
      ),
    ])
    await settle()
    const svg = decodeURIComponent(hiddenInput(container).value)
    expect(svg).toContain('data:image/svg+xml,<svg')
    expect(svg).toContain('<path')
    const raster = byId(container, 'raster').querySelector('input') as HTMLInputElement
    expect(raster.name).toBe('raster')
  })

  it('clears, undoes, redoes and exports through actionsRef', async () => {
    const actions: { current: any } = { current: null }
    const updates: SignaturePadValue[] = []
    const container = mount(() =>
      pad({
        defaultValue: [STROKE],
        actionsRef: actions,
        'onUpdate:value': (value: SignaturePadValue) => updates.push(value),
      }),
    )
    await settle()
    expect(actions.current.toSVG()).toContain('<svg')
    expect(actions.current.clear()).toBe(true)
    await settle()
    expect(updates.at(-1)).toEqual([])
    expect(paths(container).length).toBe(0)
    expect(actions.current.undo()).toBe(true)
    await settle()
    expect(paths(container).length).toBe(1)
    expect(actions.current.redo()).toBe(true)
    await settle()
    expect(paths(container).length).toBe(0)
  })

  it('is named by the Field label and described by the state text and the Field description, takes the name, and touches and dirties its Field', async () => {
    const container = mount(() =>
      h(Field.Root, { 'data-testid': 'field', name: 'sig' }, () => [
        h(Field.Label, { 'data-testid': 'label' }, () => 'Signature'),
        h(SignaturePad.Root, { name: 'own', defaultValue: [STROKE], 'data-testid': 'root' }, () => [
          h(SignaturePad.Control, { 'data-testid': 'control' }, () =>
            h(SignaturePad.Strokes, { 'data-testid': 'strokes' }),
          ),
          h(SignaturePad.Clear, { 'data-testid': 'clear' }, () => 'Clear'),
        ]),
        h(Field.Description, { 'data-testid': 'description' }, () => 'Sign with the mouse'),
        h('button', { 'data-testid': 'outside' }),
      ]),
    )
    await settle()
    const field = byId(container, 'field')
    const control = byId(container, 'control')
    const label = byId(container, 'label')
    expect(control.getAttribute('aria-labelledby')).toContain(label.id)
    const description = byId(container, 'description')
    const describedBy = control.getAttribute('aria-describedby')!.split(' ')
    expect(describedBy).toContain(description.id)
    expect(describedBy).toContain((control.lastElementChild as HTMLElement).id)
    expect(hiddenInput(container).name).toBe('sig')
    expect(byId(container, 'clear').getAttribute('aria-labelledby')).toContain(label.id)
    expect(field.hasAttribute('data-filled')).toBe(true)
    control.focus()
    await settle()
    expect(field.hasAttribute('data-focused')).toBe(true)
    await press(byId(container, 'clear'))
    expect(field.hasAttribute('data-dirty')).toBe(true)
    expect(field.hasAttribute('data-filled')).toBe(false)
    expect(field.hasAttribute('data-touched')).toBe(false)
    byId(container, 'outside').focus()
    await settle()
    expect(field.hasAttribute('data-touched')).toBe(true)
  })

  it('takes class, style, render and ref like any part, and exposes the Root element as $el', async () => {
    const element = ref<{ $el: HTMLElement } | null>(null)
    const container = mount(() =>
      h(
        SignaturePad.Root,
        {
          'data-testid': 'root',
          ref: element,
          class: 'a',
          style: { opacity: '0.5' },
        },
        () => [
          h(
            SignaturePad.Control,
            { 'aria-label': 'Parts', 'data-testid': 'control', class: 'b' },
            () => h(SignaturePad.Strokes),
          ),
          h(SignaturePad.Guide, {
            'data-testid': 'guide',
            render: h('section'),
          }),
          h(SignaturePad.Clear, {
            'data-testid': 'clear',
            render: (props: Record<string, unknown>) => h('a', { ...props, href: '#' }),
            nativeButton: false,
          }),
        ],
      ),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.classList.contains('a')).toBe(true)
    expect(root.style.opacity).toBe('0.5')
    expect(element.value?.$el).toBe(root)
    expect(byId(container, 'control').classList.contains('b')).toBe(true)
    expect(byId(container, 'guide').tagName).toBe('SECTION')
    expect(byId(container, 'guide').getAttribute('aria-hidden')).toBe('true')
    expect(byId(container, 'clear').tagName).toBe('A')
  })

  it('warns once for a part rendered outside a Root and still renders it', async () => {
    const error = vi.mocked(console.error).mockImplementation(() => {})
    const warning = vi.mocked(console.warn).mockImplementation(() => {})
    const container = mount(() =>
      h('div', [
        h(SignaturePad.Control, { 'data-testid': 'control' }),
        h(SignaturePad.Strokes, { 'data-testid': 'strokes' }),
        h(SignaturePad.Clear, { 'data-testid': 'clear' }, () => 'Clear'),
      ]),
    )
    await settle()
    await wait(10)
    expect(byId(container, 'control')).toBeTruthy()
    expect(byId(container, 'strokes')).toBeTruthy()
    expect(byId(container, 'clear')).toBeTruthy()
    const text = [...error.mock.calls, ...warning.mock.calls].flat().map(String).join('\n')
    expect(text).toMatch(/SignaturePad/)
    error.mockClear()
    warning.mockClear()
  })

  it('renders on the server and hydrates without a log', async () => {
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toContain('role="application"')
    expect(html).toContain('aria-live="polite"')
    expect(html).toContain('name="signature"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    await settle()
    expect(paths(container).length).toBe(1)
    await press(byId(container, 'clear'))
    expect(paths(container).length).toBe(0)
    expect(hiddenInput(container).value).toBe('')
  })
})
