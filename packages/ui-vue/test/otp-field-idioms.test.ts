import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { OTPField } from '../src/otp-field'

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
const slots = (container: Element) =>
  [...container.querySelectorAll('input[data-slot=""]')] as HTMLInputElement[]
const hidden = (container: Element) =>
  container.querySelector('input[aria-hidden="true"]') as HTMLInputElement
const type = async (element: HTMLInputElement, value: string) => {
  element.focus()
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(element, value)
  element.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
}
const key = async (element: Element, name: string) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
  await settle()
}
const paste = async (element: HTMLInputElement, text: string) => {
  element.focus()
  const event = new Event('paste', { bubbles: true, cancelable: true }) as Event & {
    clipboardData: unknown
  }
  event.clipboardData = { getData: () => text }
  element.dispatchEvent(event)
  await settle()
}

function otp(rootProps: Record<string, unknown> = {}, length = 4) {
  return h(OTPField.Root, { length, 'data-testid': 'root', ...rootProps }, () =>
    Array.from({ length }, (_, index) =>
      h(OTPField.Input, { key: index, 'data-slot': '', 'data-testid': `slot-${index}` }),
    ),
  )
}

const serverTree = () =>
  h(Field.Root, null, () => [
    h(Field.Label, null, () => 'Code'),
    otp({ defaultValue: '12', name: 'otp', required: true }),
  ])

describe('OTPField: the idioms of the OTPField before the primitive', () => {
  it('fills the slots while typing, moving on, with the value, the reason and completion', async () => {
    const changes: [string, string][] = []
    const completes: [string, string][] = []
    const container = mount(() =>
      otp({
        onValueChange: (value: string, details: any) => changes.push([value, details.reason]),
        onValueComplete: (value: string, details: any) => completes.push([value, details.reason]),
      }),
    )
    await settle()
    const inputs = slots(container)
    expect(inputs).toHaveLength(4)
    await type(inputs[0], '1')
    expect(document.activeElement).toBe(inputs[1])
    await type(inputs[1], '2')
    await type(inputs[2], '3')
    await type(inputs[3], '4')
    expect(inputs.map((input) => input.value)).toEqual(['1', '2', '3', '4'])
    expect(hidden(container).value).toBe('1234')
    expect(changes.map(([value]) => value)).toEqual(['1', '12', '123', '1234'])
    expect(changes[0][1]).toBe('input-change')
    expect(completes).toEqual([['1234', 'input-change']])
    expect(byId(container, 'root')!.hasAttribute('data-complete')).toBe(true)
    expect(byId(container, 'root')!.hasAttribute('data-filled')).toBe(true)
  })

  it('refuses a character `validationType` rejects, reporting it, and takes `normalizeValue`', async () => {
    const invalid = vi.fn()
    const container = mount(() => otp({ validationType: 'numeric', onValueInvalid: invalid }))
    await settle()
    await type(slots(container)[0], 'a')
    expect(slots(container)[0].value).toBe('')
    expect(invalid).toHaveBeenCalledTimes(1)
    expect(invalid.mock.calls[0][0]).toBe('a')

    const upper = mount(() =>
      otp({
        validationType: 'alphanumeric',
        normalizeValue: (value: string) => value.toUpperCase(),
      }),
    )
    await settle()
    await type(slots(upper)[0], 'b')
    expect(slots(upper)[0].value).toBe('B')
  })

  it('fills from a paste and clears with Backspace, moving back', async () => {
    const changes: [string, string][] = []
    const container = mount(() =>
      otp({
        onValueChange: (value: string, details: any) => changes.push([value, details.reason]),
      }),
    )
    await settle()
    const inputs = slots(container)
    await paste(inputs[0], '1234')
    expect(inputs.map((input) => input.value)).toEqual(['1', '2', '3', '4'])
    expect(changes.at(-1)).toEqual(['1234', 'input-paste'])
    inputs[3].focus()
    await key(inputs[3], 'Backspace')
    expect(inputs[3].value).toBe('')
    expect(changes.at(-1)![1]).toBe('keyboard')
  })

  it('moves with the arrow keys, and keeps one tab stop', async () => {
    const container = mount(() => otp({ defaultValue: '12' }))
    await settle()
    const inputs = slots(container)
    expect(inputs.map((input) => input.tabIndex)).toEqual([-1, -1, 0, -1])
    inputs[2].focus()
    await key(inputs[2], 'ArrowLeft')
    expect(document.activeElement).toBe(inputs[1])
    await key(inputs[1], 'ArrowRight')
    expect(document.activeElement).toBe(inputs[2])
  })

  it('follows a controlled `value`, and `v-model:value` after an uncanceled change', async () => {
    const value = ref('12')
    const model = vi.fn()
    const container = mount(() => otp({ value: value.value, 'onUpdate:value': model }))
    await settle()
    expect(slots(container).map((input) => input.value)).toEqual(['1', '2', '', ''])
    await type(slots(container)[2], '9')
    expect(model).toHaveBeenCalledWith('129')
    expect(slots(container)[2].value).toBe('')
    value.value = '129'
    await settle()
    expect(slots(container)[2].value).toBe('9')

    const cancel = mount(() =>
      otp({ defaultValue: '1', onValueChange: (_: string, details: any) => details.cancel() }),
    )
    await settle()
    await type(slots(cancel)[1], '5')
    expect(slots(cancel)[1].value).toBe('')
  })

  it('masks the slots, sets `inputMode`, `autoComplete`, ids, and names the hidden input', async () => {
    const container = mount(() =>
      otp({
        mask: true,
        inputMode: 'numeric',
        autoComplete: 'off',
        id: 'code',
        name: 'otp',
        form: undefined,
      }),
    )
    await settle()
    const inputs = slots(container)
    expect(inputs[0].type).toBe('password')
    expect(inputs[0].getAttribute('inputmode')).toBe('numeric')
    expect(inputs[0].id).toBe('code')
    expect(inputs[1].id).toBe('code-2')
    expect(hidden(container).name).toBe('otp')
    expect(inputs[0].getAttribute('maxlength')).toBe('4')
    expect(inputs[1].getAttribute('autocomplete')).toBe('off')
  })

  it('marks disabled, read-only and required, and ignores input while locked', async () => {
    const container = mount(() => [
      h('div', { 'data-testid': 'off' }, [otp({ disabled: true, defaultValue: '1' })]),
    ])
    await settle()
    expect(slots(container).every((input) => input.disabled)).toBe(true)
    expect(byId(container, 'root')!.hasAttribute('data-disabled')).toBe(true)

    const locked = mount(() => otp({ readOnly: true, required: true, defaultValue: '1' }))
    await settle()
    expect(slots(locked).every((input) => input.readOnly && input.required)).toBe(true)
    expect(byId(locked, 'root')!.hasAttribute('data-readonly')).toBe(true)
    await type(slots(locked)[1], '5')
    expect(slots(locked)[1].value).toBe('')
  })

  it('submits the owning form when complete with `autoSubmit`', async () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault())
    const container = mount(() =>
      h('form', { onSubmit }, [otp({ autoSubmit: true, name: 'otp' }, 2)]),
    )
    await settle()
    expect(new FormData(container.querySelector('form')!).get('otp')).toBe('')
    await type(slots(container)[0], '1')
    await type(slots(container)[1], '2')
    expect(new FormData(container.querySelector('form')!).get('otp')).toBe('12')
  })

  it('calls `className`, `style` and `render` with the state, and exposes the root and inputs', async () => {
    const root = ref<{ rootRef: { current: HTMLElement | null } } | null>(null)
    const first = ref<{ $el: HTMLElement } | null>(null)
    const container = mount(() =>
      h(
        OTPField.Root,
        {
          ref: root,
          length: 2,
          defaultValue: '1',
          'data-testid': 'root',
          className: (state: { complete: boolean }) => (state.complete ? 'done' : 'todo'),
          style: (state: { value: string }) => ({ order: String(state.value.length) }),
        },
        () => [
          h(OTPField.Input, {
            ref: first,
            'data-slot': '',
            className: (state: { index: number; filled: boolean }) =>
              `i${state.index}${state.filled ? 'f' : ''}`,
          }),
          h(OTPField.Input, {
            'data-slot': '',
            render: (props: Record<string, unknown>, state: { index: number }) =>
              h('input', { ...props, 'data-index': String(state.index) }),
          }),
        ],
      ),
    )
    await settle()
    expect(byId(container, 'root')!.className).toBe('todo')
    expect(byId(container, 'root')!.style.order).toBe('1')
    expect(slots(container)[0].className).toBe('i0f')
    expect(slots(container)[1].getAttribute('data-index')).toBe('1')
    expect(root.value!.rootRef.current).toBe(byId(container, 'root'))
    expect(first.value!.$el).toBe(slots(container)[0])
  })

  it('labels the first input in a Field, and marks touched and focused once per visit', async () => {
    const container = mount(() =>
      h(Field.Root, { 'data-testid': 'field', name: 'otp', validationMode: 'onBlur' }, () => [
        h(Field.Label, { 'data-testid': 'label' }, () => 'Code'),
        otp(),
        h('button', { type: 'button', 'data-testid': 'outside' }),
      ]),
    )
    await settle()
    const inputs = slots(container)
    expect(byId(container, 'label')!.getAttribute('for')).toBe(inputs[0].id)
    inputs[0].focus()
    await settle()
    expect(byId(container, 'field')!.hasAttribute('data-focused')).toBe(true)
    inputs[1].focus()
    await settle()
    expect(byId(container, 'field')!.hasAttribute('data-focused')).toBe(true)
    byId(container, 'outside')!.focus()
    await settle()
    expect(byId(container, 'field')!.hasAttribute('data-focused')).toBe(false)
    expect(byId(container, 'field')!.hasAttribute('data-touched')).toBe(true)
    await type(inputs[0], '1')
    expect(byId(container, 'field')!.hasAttribute('data-dirty')).toBe(true)
  })

  it('submits through a Form with the code', async () => {
    const onFormSubmit = vi.fn()
    const container = mount(() =>
      h(Form, { onFormSubmit }, () =>
        h(Field.Root, { name: 'otp' }, () => otp({ defaultValue: '1234' })),
      ),
    )
    await settle()
    container
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle()
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ otp: '1234' })
  })

  it('renders on the server, and hydrates with no warning', async () => {
    const html = await renderToString(createSSRApp({ render: serverTree }))
    expect(html).toContain('role="group"')
    expect(html).toContain('maxlength="4"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render: serverTree })
    app.mount(container)
    await settle()
    expect(slots(container).map((input) => input.value)).toEqual(['1', '2', '', ''])
    app.unmount()
    container.remove()
  })
})
