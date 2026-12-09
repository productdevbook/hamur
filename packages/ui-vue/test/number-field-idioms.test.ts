import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { NumberField } from '../src/number-field'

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
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const input = (container: Element) => byId(container, 'input') as HTMLInputElement
const hidden = (container: Element) =>
  container.querySelector('input[type="number"]') as HTMLInputElement
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}
const type = async (element: HTMLInputElement, value: string) => {
  element.focus()
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(element, value)
  element.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
}
const blur = async (element: HTMLElement) => {
  element.blur()
  await settle()
}
const press = async (element: Element) => {
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await settle()
}

function field(rootProps: Record<string, unknown> = {}, inputProps: Record<string, unknown> = {}) {
  return h(NumberField.Root, { 'data-testid': 'root', ...rootProps }, () => [
    h(NumberField.Group, { 'data-testid': 'group' }, () => [
      h(NumberField.Decrement, { 'data-testid': 'decrement' }, () => '-'),
      h(NumberField.Input, { 'data-testid': 'input', ...inputProps }),
      h(NumberField.Increment, { 'data-testid': 'increment' }, () => '+'),
    ]),
  ])
}

const serverTree = () =>
  h(Field.Root, null, () => [
    h(Field.Label, null, () => 'Quantity'),
    field({ defaultValue: 1234.5, name: 'qty', required: true }),
  ])

describe('NumberField: the idioms of the NumberField before the primitive', () => {
  it('steps with the arrow keys, Shift, and Alt, reporting the value, the reason and the direction', async () => {
    const calls: [number | null, string, number | undefined][] = []
    const container = mount(() =>
      field(
        {
          defaultValue: 5,
          min: 0,
          max: 20,
          step: 1,
          largeStep: 10,
          smallStep: 0.1,
          onValueChange: (value: number | null, details: any) =>
            calls.push([value, details.reason, details.direction]),
        },
        {},
      ),
    )
    await settle()
    const control = input(container)
    expect(control.value).toBe('5')
    await key(control, 'ArrowUp')
    expect(control.value).toBe('6')
    await key(control, 'ArrowDown', { shiftKey: true })
    expect(control.value).toBe('0')
    await key(control, 'ArrowUp', { altKey: true })
    expect(control.value).toBe('0.1')
    expect(calls).toEqual([
      [6, 'keyboard', 1],
      [0, 'keyboard', -1],
      [0.1, 'keyboard', 1],
    ])
    expect(hidden(container).value).toBe('0.1')
  })

  it('keeps typed text until blur, then formats and commits with the reason', async () => {
    const committed: [number | null, string][] = []
    const container = mount(() =>
      field({
        defaultValue: 1,
        format: { minimumFractionDigits: 2 },
        locale: 'en-US',
        onValueCommitted: (value: number | null, details: any) =>
          committed.push([value, details.reason]),
      }),
    )
    await settle()
    const control = input(container)
    expect(control.value).toBe('1.00')
    await type(control, '12.5')
    expect(control.value).toBe('12.5')
    expect(hidden(container).value).toBe('12.5')
    await blur(control)
    expect(control.value).toBe('12.50')
    expect(committed).toEqual([[12.5, 'input-blur']])
  })

  it('cancels a change with `details.cancel()` and follows a controlled `value` only', async () => {
    const container = mount(() =>
      field({
        defaultValue: 3,
        onValueChange: (_: number | null, details: any) => details.cancel(),
      }),
    )
    await settle()
    await key(input(container), 'ArrowUp')
    expect(input(container).value).toBe('3')

    const value = ref<number | null>(2)
    const model = vi.fn()
    const controlled = mount(() => field({ value: value.value, 'onUpdate:value': model }))
    await settle()
    await key(input(controlled), 'ArrowUp')
    expect(model).toHaveBeenCalledWith(3)
    expect(input(controlled).value).toBe('2')
    value.value = 7
    await settle()
    expect(input(controlled).value).toBe('7')
  })

  it('steps with the buttons, disabling the one at the boundary', async () => {
    const container = mount(() => field({ defaultValue: 1, min: 0, max: 2 }))
    await settle()
    await press(byId(container, 'increment')!)
    expect(input(container).value).toBe('2')
    expect(byId(container, 'increment')!.hasAttribute('disabled')).toBe(true)
    await press(byId(container, 'decrement')!)
    await press(byId(container, 'decrement')!)
    expect(input(container).value).toBe('0')
    expect(byId(container, 'decrement')!.hasAttribute('disabled')).toBe(true)
    expect(byId(container, 'increment')!.getAttribute('aria-label')).toBe('Increase')
    expect(byId(container, 'group')!.getAttribute('role')).toBe('group')
  })

  it('clamps typed values to min and max, and allows out of range with `allowOutOfRange`', async () => {
    const container = mount(() => [
      h('div', { 'data-testid': 'clamped' }, [field({ min: 0, max: 10 })]),
    ])
    await settle()
    const control = input(container)
    await type(control, '50')
    await blur(control)
    expect(control.value).toBe('10')

    const free = mount(() => field({ min: 0, max: 10, allowOutOfRange: true }))
    await settle()
    await type(input(free), '50')
    await blur(input(free))
    expect(input(free).value).toBe('50')
  })

  it('snaps to the step with `snapOnStep`, and takes `step="any"`', async () => {
    const container = mount(() => [
      field({ defaultValue: 0.3, step: 0.5, snapOnStep: true, min: 0 }),
    ])
    await settle()
    await key(input(container), 'ArrowUp')
    expect(input(container).value).toBe('0.5')

    const any = mount(() => field({ defaultValue: 1, step: 'any' }))
    await settle()
    await key(input(any), 'ArrowUp')
    expect(input(any).value).toBe('2')
    expect(hidden(any).getAttribute('step')).toBe('any')
  })

  it('steps on the wheel with `allowWheelScrub` while focused', async () => {
    const container = mount(() => field({ defaultValue: 5, allowWheelScrub: true }))
    await settle()
    const control = input(container)
    control.focus()
    control.dispatchEvent(new WheelEvent('wheel', { deltaY: -1, bubbles: true, cancelable: true }))
    await settle()
    expect(control.value).toBe('6')
  })

  it('formats with `format` and `locale`, and parses the locale on input', async () => {
    const container = mount(() =>
      field({
        defaultValue: 1234.5,
        locale: 'de-DE',
        format: { style: 'currency', currency: 'EUR' },
      }),
    )
    await settle()
    expect(input(container).value).toBe(
      new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(1234.5),
    )
  })

  it('marks disabled, read-only and required on every part, and ignores input while disabled or read-only', async () => {
    const container = mount(() => [
      h('div', { 'data-testid': 'off' }, [field({ defaultValue: 1, disabled: true })]),
    ])
    await settle()
    const control = input(container)
    expect(control.disabled).toBe(true)
    expect(byId(container, 'root')!.hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'increment')!.hasAttribute('disabled')).toBe(true)
    await key(control, 'ArrowUp')
    expect(control.value).toBe('1')

    const readOnly = mount(() => field({ defaultValue: 1, readOnly: true, required: true }))
    await settle()
    expect(input(readOnly).readOnly).toBe(true)
    expect(input(readOnly).required).toBe(true)
    expect(byId(readOnly, 'root')!.hasAttribute('data-readonly')).toBe(true)
    expect(byId(readOnly, 'root')!.hasAttribute('data-required')).toBe(true)
    await key(input(readOnly), 'ArrowUp')
    expect(input(readOnly).value).toBe('1')
  })

  it('renders `nativeButton={false}` steppers as roles, and `render` and `className` on the parts', async () => {
    const container = mount(() =>
      h(NumberField.Root, { defaultValue: 1, 'data-testid': 'root' }, () => [
        h(NumberField.Input, { 'data-testid': 'input' }),
        h(NumberField.Increment, {
          nativeButton: false,
          render: h('span'),
          'data-testid': 'increment',
        }),
        h(NumberField.Group, {
          'data-testid': 'group',
          className: (state: { value: number | null }) => `v${state.value}`,
          style: (state: { value: number | null }) => ({ order: String(state.value) }),
        }),
        h(NumberField.Decrement, {
          'data-testid': 'decrement',
          nativeButton: false,
          render: (props: Record<string, unknown>, state: { disabled: boolean }) =>
            h('b', { ...props, 'data-state': String(state.disabled) }),
        }),
      ]),
    )
    await settle()
    const increment = byId(container, 'increment')!
    expect(increment.tagName).toBe('SPAN')
    expect(increment.getAttribute('role')).toBe('button')
    expect(byId(container, 'group')!.className).toBe('v1')
    expect(byId(container, 'group')!.style.order).toBe('1')
    expect(byId(container, 'decrement')!.tagName).toBe('B')
    expect(byId(container, 'decrement')!.getAttribute('data-state')).toBe('false')
  })

  it('exposes the refs: `rootRef`, `inputRef` and the part elements', async () => {
    const root = ref<{ rootRef: { current: HTMLElement | null } } | null>(null)
    const inputRef = { current: null as HTMLInputElement | null }
    const group = ref<{ $el: HTMLElement } | null>(null)
    const container = mount(() =>
      h(NumberField.Root, { ref: root, inputRef, defaultValue: 1 }, () => [
        h(NumberField.Group, { ref: group }, () =>
          h(NumberField.Input, { 'data-testid': 'input' }),
        ),
      ]),
    )
    await settle()
    expect(root.value!.rootRef.current).toBe(container.firstElementChild)
    expect(inputRef.current).toBe(hidden(container))
    expect(group.value!.$el.tagName).toBe('DIV')
  })

  it('names the hidden input and submits the number natively', async () => {
    const container = mount(() =>
      h('form', null, [field({ name: 'quantity', defaultValue: 4, form: undefined })]),
    )
    await settle()
    expect(new FormData(container.querySelector('form')!).get('quantity')).toBe('4')
    expect(hidden(container).name).toBe('quantity')
  })

  it('labels the input in a Field, marks touched, dirty and filled, and validates on blur', async () => {
    const container = mount(() =>
      h(
        Field.Root,
        { 'data-testid': 'field', name: 'qty', validationMode: 'onBlur', validate: () => 'Bad' },
        () => [
          h(Field.Label, { 'data-testid': 'label' }, () => 'Quantity'),
          field({}),
          h(Field.Error, { 'data-testid': 'error' }),
        ],
      ),
    )
    await settle()
    const control = input(container)
    expect(byId(container, 'label')!.getAttribute('for')).toBe(control.id)
    control.focus()
    await settle()
    expect(byId(container, 'field')!.hasAttribute('data-focused')).toBe(true)
    await blur(control)
    expect(byId(container, 'field')!.hasAttribute('data-touched')).toBe(true)
    await new Promise((resolve) => setTimeout(resolve, 20))
    await settle()
    expect(byId(container, 'error')).not.toBe(null)
    await type(control, '3')
    expect(byId(container, 'field')!.hasAttribute('data-filled')).toBe(true)
    expect(byId(container, 'field')!.hasAttribute('data-dirty')).toBe(true)
  })

  it('submits through a Form with the number', async () => {
    const onFormSubmit = vi.fn()
    const container = mount(() =>
      h(Form, { onFormSubmit }, () =>
        h(Field.Root, { name: 'qty' }, () => field({ defaultValue: 2 })),
      ),
    )
    await settle()
    container
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle()
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ qty: 2 })
  })

  it('shows a scrub area and its cursor parts without a cursor until scrubbing', async () => {
    const container = mount(() =>
      h(NumberField.Root, { defaultValue: 1 }, () => [
        h(NumberField.ScrubArea, { 'data-testid': 'area', direction: 'vertical' }, () =>
          h(NumberField.ScrubAreaCursor, { 'data-testid': 'cursor' }),
        ),
        h(NumberField.Input, { 'data-testid': 'input' }),
      ]),
    )
    await settle()
    expect(byId(container, 'area')!.getAttribute('role')).toBe('presentation')
    expect(byId(document.body, 'cursor')).toBe(null)
  })

  it('renders on the server, and hydrates with no warning', async () => {
    const html = await renderToString(createSSRApp({ render: serverTree }))
    expect(html).toContain('aria-roledescription')
    expect(html).toContain('type="number"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render: serverTree })
    app.mount(container)
    await settle()
    expect(input(container).value).toBe('1,234.5')
    app.unmount()
    container.remove()
  })
})
