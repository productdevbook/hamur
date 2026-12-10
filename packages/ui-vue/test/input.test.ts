import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { Input } from '../src/input'

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

async function mount(render: () => ReturnType<typeof h>) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  await nextTick()
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return { container, input: container.querySelector('input') as HTMLInputElement }
}

const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
const type = async (input: HTMLInputElement, value: string) => {
  setValue.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }))
  await nextTick()
}
const fire = async (element: Element, event: Event) => {
  element.dispatchEvent(event)
  await nextTick()
}
const key = (name: string) => new KeyboardEvent('keydown', { key: name, bubbles: true })

describe('Input: the idioms of the Input before the primitive', () => {
  it('renders an input that keeps its own value while uncontrolled', async () => {
    const onValueChange = vi.fn()
    const { input } = await mount(() => h(Input, { defaultValue: 'a', onValueChange }))
    expect(input.value).toBe('a')
    expect(input.getAttribute('value')).toBe('a')
    await type(input, 'ab')
    await type(input, 'abc')
    expect(input.value).toBe('abc')
    expect(onValueChange).toHaveBeenCalledTimes(2)
    expect(onValueChange.mock.lastCall![0]).toBe('abc')
    expect(onValueChange.mock.lastCall![1]).toMatchObject({ reason: 'none' })
    expect(onValueChange.mock.lastCall![1].event.type).toBe('input')
  })

  it('follows a controlled value through v-model:value', async () => {
    const accepted = ref('x')
    const model = await mount(() =>
      h(Input, {
        value: accepted.value,
        'onUpdate:value': (next: string) => (accepted.value = next),
      }),
    )
    await type(model.input, 'xy')
    expect(accepted.value).toBe('xy')
    expect(model.input.value).toBe('xy')
    accepted.value = 'z'
    await nextTick()
    expect(model.input.value).toBe('z')
  })

  it('does not emit update:value for a canceled change', async () => {
    const update = vi.fn()
    const { input } = await mount(() =>
      h(Input, {
        defaultValue: '',
        onValueChange: (_: string, details: any) => details.cancel(),
        'onUpdate:value': update,
      }),
    )
    await type(input, 'a')
    expect(update).not.toHaveBeenCalled()
  })

  it('takes a number value and a changing defaultValue without overwriting typed text', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const numeric = await mount(() => h(Input, { value: 5, onValueChange: () => {} }))
      expect(numeric.input.value).toBe('5')
      const initial = ref('')
      const { input } = await mount(() => h(Input, { defaultValue: initial.value }))
      initial.value = 'next'
      await nextTick()
      expect(input.value).toBe('next')
      await type(input, 'typed')
      initial.value = 'other'
      await nextTick()
      expect(input.value).toBe('typed')
      expect(error).not.toHaveBeenCalled()
      expect(warn).not.toHaveBeenCalled()
    } finally {
      error.mockRestore()
      warn.mockRestore()
    }
  })

  it('calls the author handlers first, in either listener spelling, and preventBaseUIHandler() skips onValueChange', async () => {
    const order: string[] = []
    const { input } = await mount(() =>
      h(Input, {
        onInput: () => order.push('onInput'),
        onChange: () => order.push('onChange'),
        onValueChange: () => order.push('onValueChange'),
        onKeyDown: () => order.push('onKeyDown'),
        onFocus: () => order.push('onFocus'),
        onBlur: () => order.push('onBlur'),
      }),
    )
    input.focus()
    await fire(input, key('a'))
    await type(input, 'a')
    input.blur()
    await nextTick()
    expect(order).toEqual(['onFocus', 'onKeyDown', 'onInput', 'onValueChange', 'onBlur'])

    const lower: string[] = []
    const second = await mount(() =>
      h(Input, { onKeydown: () => lower.push('onKeydown'), onInput: () => lower.push('onInput') }),
    )
    await fire(second.input, key('a'))
    await type(second.input, 'a')
    expect(lower).toEqual(['onKeydown', 'onInput'])

    const onValueChange = vi.fn()
    const prevented = await mount(() =>
      h(Input, { onInput: (event: any) => event.preventBaseUIHandler(), onValueChange }),
    )
    await type(prevented.input, 'ab')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('passes the native input attributes through', async () => {
    const { input } = await mount(() =>
      h(Input, {
        type: 'email',
        placeholder: 'Email',
        required: true,
        readonly: true,
        maxlength: 4,
        autocomplete: 'email',
        form: 'other',
        'aria-label': 'Email',
        'data-testid': 'input',
        id: 'own',
        name: 'email',
      }),
    )
    expect(input.type).toBe('email')
    expect(input.placeholder).toBe('Email')
    expect(input.required).toBe(true)
    expect(input.readOnly).toBe(true)
    expect(input.maxLength).toBe(4)
    expect(input.getAttribute('autocomplete')).toBe('email')
    expect(input.getAttribute('form')).toBe('other')
    expect(input.getAttribute('aria-label')).toBe('Email')
    expect(input.getAttribute('data-testid')).toBe('input')
    expect(input.id).toBe('own')
    expect(input.name).toBe('email')
  })

  it('takes a template ref and a function ref', async () => {
    const template = ref<any>(null)
    const fn = vi.fn()
    const { input } = await mount(() => h(Input, { ref: template }))
    expect(template.value.$el).toBe(input)
    const second = await mount(() => h(Input, { ref: fn }))
    expect(
      fn.mock.calls.some(([value]) => value?.$el === second.input || value === second.input),
    ).toBe(true)
  })

  it('renders class and style in every form, and render as an element or a function', async () => {
    const { input } = await mount(() =>
      h(Input, {
        disabled: true,
        class: ['own', { on: true }],
        style: { opacity: 0.5 },
      }),
    )
    expect(input.className).toBe('own on')
    expect(input.style.opacity).toBe('0.5')
    expect(input.hasAttribute('data-disabled')).toBe(true)

    const { container } = await mount(() =>
      h(Input, {
        disabled: true,
        render: h('textarea', { 'data-own': '' }),
        className: (state: any) => (state.disabled ? 'off' : 'on'),
        style: (state: any) => ({ opacity: state.disabled ? 0.5 : 1 }),
      }),
    )
    const area = container.querySelector('textarea')!
    expect(area.hasAttribute('data-own')).toBe(true)
    expect(area.className).toBe('off')
    expect(area.style.opacity).toBe('0.5')
    expect(area.hasAttribute('data-disabled')).toBe(true)

    const state = vi.fn()
    await mount(() =>
      h(Input, {
        render: (props: any, s: any) => {
          state(s)
          return h('input', props)
        },
      }),
    )
    expect(state.mock.lastCall![0]).toEqual({
      disabled: false,
      touched: false,
      dirty: false,
      valid: null,
      filled: false,
      focused: false,
    })
  })

  it('is labelled and described by its Field, beside the author ids', async () => {
    const { container, input } = await mount(() =>
      h(Field.Root, null, () => [
        h(Field.Label, null, () => 'Name'),
        h(Input, { 'aria-describedby': 'own' }),
        h(Field.Description, null, () => 'Help'),
      ]),
    )
    const label = container.querySelector('label')!
    const description = container.querySelector('p')!
    expect(label.htmlFor).toBe(input.id)
    expect(input.getAttribute('aria-labelledby')).toBe(label.id)
    expect(new Set(input.getAttribute('aria-describedby')!.split(' '))).toEqual(
      new Set(['own', description.id]),
    )
  })

  it("keeps the Field label's aria-labelledby beside an author aria-label", async () => {
    const { container, input } = await mount(() =>
      h(Field.Root, null, () => [
        h(Field.Label, null, () => 'Name'),
        h(Input, { 'aria-label': 'Full name' }),
      ]),
    )
    expect(input.getAttribute('aria-label')).toBe('Full name')
    expect(input.getAttribute('aria-labelledby')).toBe(container.querySelector('label')!.id)
  })

  it('writes the Field state as data attributes', async () => {
    const { container, input } = await mount(() =>
      h(Field.Root, { validationMode: 'onBlur' }, () => [
        h(Input, { required: true }),
        h(Field.Error, { match: 'valueMissing' }, () => 'Required'),
      ]),
    )
    expect(input.hasAttribute('data-filled')).toBe(false)
    input.focus()
    await nextTick()
    expect(input.hasAttribute('data-focused')).toBe(true)
    await type(input, 'a')
    expect(input.hasAttribute('data-dirty')).toBe(true)
    expect(input.hasAttribute('data-filled')).toBe(true)
    await type(input, '')
    input.blur()
    await nextTick()
    await nextTick()
    expect(input.hasAttribute('data-touched')).toBe(true)
    expect(input.hasAttribute('data-focused')).toBe(false)
    expect(input.hasAttribute('data-invalid')).toBe(true)
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(container.textContent).toContain('Required')
    await type(input, 'b')
    input.focus()
    input.blur()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
    expect(input.hasAttribute('data-valid')).toBe(true)
  })

  it('takes its name and disabled state from its Field, and submits its value', async () => {
    const onFormSubmit = vi.fn()
    const disabled = ref(false)
    const { container, input } = await mount(() =>
      h(Form, { onFormSubmit }, () => [
        h(Field.Root, { name: 'city', disabled: disabled.value }, () =>
          h(Input, { name: 'own', defaultValue: 'Rome' }),
        ),
        h('button', { type: 'submit' }, 'Send'),
      ]),
    )
    expect(input.name).toBe('city')
    await type(input, 'Oslo')
    container.querySelector('button')!.click()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(onFormSubmit.mock.lastCall![0]).toEqual({ city: 'Oslo' })
    disabled.value = true
    await nextTick()
    expect(input.disabled).toBe(true)
    expect(input.hasAttribute('data-disabled')).toBe(true)
  })

  it('validates on Enter', async () => {
    const validate = vi.fn(() => null)
    const { input } = await mount(() =>
      h(Field.Root, { validationMode: 'onBlur', validate }, () => h(Input)),
    )
    await type(input, 'v')
    await fire(input, key('Enter'))
    expect(validate.mock.lastCall![0]).toBe('v')
  })

  it('focuses an input that mounts after the first render when autoFocus is set', async () => {
    const shown = ref(false)
    const { container } = await mount(() =>
      h('div', null, shown.value ? [h(Field.Root, null, () => h(Input, { autoFocus: true }))] : []),
    )
    expect(document.activeElement).toBe(document.body)
    shown.value = true
    await nextTick()
    const input = container.querySelector('input')!
    expect(document.activeElement).toBe(input)
    expect(input.hasAttribute('data-focused')).toBe(true)
  })

  it('renders on the server and hydrates in a Field with no warning', async () => {
    const tree = () =>
      h(Field.Root, { name: 'news' }, () => [
        h(Field.Label, null, () => 'News'),
        h(Input, { defaultValue: 'hello', disabled: true }),
        h(Field.Description, null, () => 'Weekly'),
      ])
    const html = await renderToString(createSSRApp({ render: tree }))
    expect(html).toContain('value="hello"')
    expect(html).toContain('name="news"')
    expect(html).toMatch(/ data-disabled[ =>]/)
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const app = createSSRApp({ render: tree })
      app.mount(container)
      await nextTick()
      cleanups.push(() => {
        app.unmount()
        container.remove()
      })
      expect(warn).not.toHaveBeenCalled()
      const input = container.querySelector('input')!
      expect(input.value).toBe('hello')
      expect(input.getAttribute('aria-labelledby')).toBe(container.querySelector('label')!.id)
      expect(input.getAttribute('aria-describedby')).toBe(container.querySelector('p')!.id)
    } finally {
      warn.mockRestore()
    }
  })
})
