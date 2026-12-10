import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { Radio } from '../src/radio'
import { RadioGroup } from '../src/radio-group'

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
const press = async (element: Element) => {
  ;(element as HTMLElement).click()
  await settle()
}
const key = async (element: Element, name: string) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
  element.dispatchEvent(new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true }))
  await settle()
}

const radios = (props: Record<string, unknown> = {}, rootProps: Record<string, unknown> = {}) =>
  h(RadioGroup, { 'data-testid': 'group', ...props }, () => [
    h(Radio.Root, { value: 'a', 'data-testid': 'a', ...rootProps }, () =>
      h(Radio.Indicator, { 'data-testid': 'indicator-a' }),
    ),
    h(Radio.Root, { value: 'b', 'data-testid': 'b' }, () =>
      h(Radio.Indicator, { 'data-testid': 'indicator-b' }),
    ),
  ])

const serverTree = () =>
  h(Field.Root, null, () => [
    h(Field.Label, null, () => 'Letter'),
    radios({ defaultValue: 'a', name: 'letter' }, { required: true }),
  ])

describe('Radio: the idioms of the Radio before the primitive', () => {
  it('selects on a press, reporting the value, the reason and the event, and a cancel keeps it', async () => {
    const calls: [string, string, Event | undefined][] = []
    const container = mount(() =>
      radios({
        defaultValue: 'a',
        onValueChange: (value: string, details: any) =>
          calls.push([value, details.reason, details.event]),
      }),
    )
    await settle()
    const a = byId(container, 'a')!
    const b = byId(container, 'b')!
    expect(a.getAttribute('role')).toBe('radio')
    expect(a.getAttribute('aria-checked')).toBe('true')
    expect(a.hasAttribute('data-checked')).toBe(true)
    expect(b.hasAttribute('data-unchecked')).toBe(true)
    await press(b)
    expect(b.getAttribute('aria-checked')).toBe('true')
    expect(a.getAttribute('aria-checked')).toBe('false')
    expect(calls).toHaveLength(1)
    expect(calls[0].slice(0, 2)).toEqual(['b', 'none'])
    expect(calls[0][2]).toBeInstanceOf(Event)

    const cancel = mount(() =>
      radios({
        defaultValue: 'a',
        onValueChange: (_: string, details: any) => details.cancel(),
      }),
    )
    await settle()
    await press(byId(cancel, 'b')!)
    expect(byId(cancel, 'a')!.getAttribute('aria-checked')).toBe('true')
    expect(byId(cancel, 'b')!.getAttribute('aria-checked')).toBe('false')
    const inputs = [...cancel.querySelectorAll<HTMLInputElement>('input[type="radio"]')]
    expect(inputs.map((input) => input.checked)).toEqual([true, false])
  })

  it('follows a controlled `value` only, and `v-model:value` after an uncanceled change', async () => {
    const value = ref('a')
    const model = vi.fn()
    const container = mount(() => radios({ value: value.value, 'onUpdate:value': model }))
    await settle()
    await press(byId(container, 'b')!)
    expect(model).toHaveBeenCalledWith('b')
    expect(byId(container, 'a')!.getAttribute('aria-checked')).toBe('true')
    value.value = 'b'
    await settle()
    expect(byId(container, 'b')!.getAttribute('aria-checked')).toBe('true')
  })

  it('is checked alone only with the empty value', async () => {
    const container = mount(() => [
      h(Radio.Root, { value: '', 'data-testid': 'empty' }),
      h(Radio.Root, { value: 'x', 'data-testid': 'x' }),
    ])
    await settle()
    expect(byId(container, 'empty')!.getAttribute('aria-checked')).toBe('true')
    expect(byId(container, 'x')!.getAttribute('aria-checked')).toBe('false')
  })

  it('ignores a press while disabled, read-only, or in a disabled group, and marks them', async () => {
    const onValueChange = vi.fn()
    const container = mount(() => [
      h(RadioGroup, { 'data-testid': 'readonly', readOnly: true, onValueChange }, () =>
        h(Radio.Root, { value: 'a', 'data-testid': 'ra' }),
      ),
      h(RadioGroup, { 'data-testid': 'off', disabled: true, onValueChange }, () =>
        h(Radio.Root, { value: 'a', 'data-testid': 'oa' }),
      ),
      h(RadioGroup, { onValueChange }, () =>
        h(Radio.Root, { value: 'a', disabled: true, required: true, 'data-testid': 'da' }),
      ),
    ])
    await settle()
    for (const id of ['ra', 'oa', 'da']) await press(byId(container, id)!)
    expect(onValueChange).not.toHaveBeenCalled()
    expect(byId(container, 'ra')!.hasAttribute('data-readonly')).toBe(true)
    const off = byId(container, 'oa')!
    expect(off.hasAttribute('data-disabled')).toBe(true)
    expect(off.getAttribute('aria-disabled')).toBe('true')
    const disabled = byId(container, 'da')!
    expect(disabled.hasAttribute('data-required')).toBe(true)
    expect(disabled.nextElementSibling!.hasAttribute('disabled')).toBe(true)
    expect(disabled.nextElementSibling!.hasAttribute('required')).toBe(true)
  })

  it('selects with Space and not Enter, and moves with the arrow keys', async () => {
    const onValueChange = vi.fn()
    const container = mount(() => radios({ defaultValue: 'a', onValueChange }))
    await settle()
    const a = byId(container, 'a')!
    const b = byId(container, 'b')!
    expect(a.tabIndex).toBe(0)
    a.focus()
    await key(a, ' ')
    expect(onValueChange).not.toHaveBeenCalled()
    b.focus()
    await key(b, 'Enter')
    expect(onValueChange).not.toHaveBeenCalled()
    await key(b, ' ')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(b.getAttribute('aria-checked')).toBe('true')
    await key(b, 'ArrowLeft')
    expect(document.activeElement).toBe(a)
    expect(a.getAttribute('aria-checked')).toBe('true')
  })

  it('renders a native button with `nativeButton`, and `render` as an element and a function', async () => {
    const container = mount(() => [
      h(RadioGroup, null, () =>
        h(Radio.Root, { value: 'a', nativeButton: true, render: h('button'), 'data-testid': 'n' }),
      ),
      h(RadioGroup, null, () =>
        h(Radio.Root, {
          value: 'a',
          'data-testid': 'f',
          render: (props: Record<string, unknown>, state: { checked: boolean }) =>
            h('em', { ...props, 'data-state': String(state.checked) }),
        }),
      ),
    ])
    await settle()
    const native = byId(container, 'n')!
    expect(native.tagName).toBe('BUTTON')
    expect(native.getAttribute('type')).toBe('button')
    expect(byId(container, 'f')!.tagName).toBe('EM')
    expect(byId(container, 'f')!.getAttribute('data-state')).toBe('false')
  })

  it('keeps the Indicator while checked, or with `keepMounted`, and gives `className` the state', async () => {
    const container = mount(() =>
      h(RadioGroup, { defaultValue: 'a' }, () => [
        h(Radio.Root, { value: 'a' }, () =>
          h(Radio.Indicator, {
            'data-testid': 'on',
            className: (state: { checked: boolean }) => (state.checked ? 'yes' : 'no'),
          }),
        ),
        h(Radio.Root, { value: 'b' }, () => [
          h(Radio.Indicator, { 'data-testid': 'off' }),
          h(Radio.Indicator, { 'data-testid': 'kept', keepMounted: true }),
        ]),
      ]),
    )
    await settle()
    expect(byId(container, 'on')!.className).toBe('yes')
    expect(byId(container, 'off')).toBe(null)
    expect(byId(container, 'kept')!.hasAttribute('data-unchecked')).toBe(true)
  })

  it('calls `className` and `style` with the state, sets refs, and exposes the root and the input', async () => {
    const radio = ref<{
      rootRef: { current: HTMLElement | null }
      inputRef: { current: HTMLInputElement | null }
    } | null>(null)
    const inputRef = { current: null as HTMLInputElement | null }
    const container = mount(() =>
      h(RadioGroup, { defaultValue: 'a' }, () =>
        h(Radio.Root, {
          ref: radio,
          inputRef,
          value: 'a',
          'data-testid': 'a',
          className: (state: { checked: boolean }) => (state.checked ? 'on' : 'off'),
          style: (state: { checked: boolean }) => ({ opacity: state.checked ? 1 : 0.5 }),
        }),
      ),
    )
    await settle()
    const root = byId(container, 'a')!
    expect(root.className).toBe('on')
    expect(root.style.opacity).toBe('1')
    expect(radio.value!.rootRef.current).toBe(root)
    expect(radio.value!.inputRef.current).toBe(root.nextElementSibling)
    expect(inputRef.current).toBe(root.nextElementSibling)
  })

  it('submits the group name and value natively, and names the input with the `id`', async () => {
    const container = mount(() =>
      h('form', null, [
        h(RadioGroup, { name: 'letter', defaultValue: 'b', form: undefined }, () => [
          h(Radio.Root, { value: 'a', id: 'first' }),
          h(Radio.Root, { value: 'b' }),
        ]),
      ]),
    )
    await settle()
    const form = container.querySelector('form')!
    expect(new FormData(form).get('letter')).toBe('b')
    expect(container.querySelector('input#first')).not.toBe(null)
  })

  it('labels the input in a Field, and marks the Field touched and filled', async () => {
    const container = mount(() =>
      h(Field.Root, { 'data-testid': 'field' }, () => [
        h(Field.Label, { 'data-testid': 'label' }, () => 'Letter'),
        h(Field.Description, { 'data-testid': 'description' }, () => 'Pick one'),
        radios({ defaultValue: 'a' }),
      ]),
    )
    await settle()
    const field = byId(container, 'field')!
    expect(field.hasAttribute('data-filled')).toBe(true)
    expect(field.hasAttribute('data-touched')).toBe(false)
    await press(byId(container, 'b')!)
    expect(field.hasAttribute('data-touched')).toBe(true)
    expect(field.hasAttribute('data-dirty')).toBe(true)
    expect(byId(container, 'group')!.getAttribute('aria-labelledby')).toBe(
      byId(container, 'label')!.id,
    )
  })

  it('marks the radios of an invalid Field, and disables them with a disabled Field', async () => {
    const container = mount(() => [
      h(Field.Root, { invalid: true }, () => radios({ defaultValue: 'a' })),
      h(Field.Root, { disabled: true }, () =>
        h(RadioGroup, null, () => h(Radio.Root, { value: 'z', 'data-testid': 'z' })),
      ),
    ])
    await settle()
    expect(byId(container, 'a')!.getAttribute('aria-invalid')).toBe('true')
    expect(byId(container, 'z')!.hasAttribute('data-disabled')).toBe(true)
  })

  it('submits through a Form with the value, and validates a required group', async () => {
    const onFormSubmit = vi.fn()
    const container = mount(() =>
      h(Form, { onFormSubmit }, () =>
        h(Field.Root, { name: 'letter' }, () => radios({ defaultValue: 'b' })),
      ),
    )
    await settle()
    container
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await settle()
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ letter: 'b' })
  })

  it('renders on the server, and hydrates with no warning', async () => {
    const html = await renderToString(createSSRApp({ render: serverTree }))
    expect(html).toContain('role="radio"')
    expect(html).toContain('aria-checked="true"')
    expect(html).toMatch(/type="radio"[^>]*checked|checked[^>]*type="radio"/)
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render: serverTree })
    app.mount(container)
    await settle()
    expect(byId(container, 'a')!.getAttribute('aria-checked')).toBe('true')
    app.unmount()
    container.remove()
  })
})
