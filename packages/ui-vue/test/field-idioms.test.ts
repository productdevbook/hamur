import { createApp, createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import type { PropType, VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field, unstable_useHasFieldRoot } from '../src/field'
import { Fieldset } from '../src/fieldset'
import { Form } from '../src/form'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []
beforeEach(() => {
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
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
const input = (container: Element) => container.querySelector('input') as HTMLInputElement
const type = async (element: HTMLInputElement, value: string) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(element, value)
  element.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
}
const submit = async (form: HTMLFormElement) => {
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await settle()
}

const Probe = defineComponent({
  props: { seen: { type: Array as PropType<boolean[]>, required: true } },
  setup(props) {
    props.seen.push(unstable_useHasFieldRoot())
    return () => null
  },
})

const serverTree = () =>
  h(Form, { errors: { email: 'Taken' } }, () =>
    h(Fieldset.Root, null, () => [h(Fieldset.Legend, null, () => 'Account'), email()]),
  )

function email(rootProps: Record<string, unknown> = {}, required = true) {
  return h(Field.Root, { name: 'email', 'data-testid': 'root', ...rootProps }, () => [
    h(Field.Label, { 'data-testid': 'label' }, () => 'Email'),
    h(Field.Control, { required, 'data-testid': 'control' }),
    h(Field.Description, { 'data-testid': 'description' }, () => 'We never share it'),
    h(Field.Error, { 'data-testid': 'error' }),
  ])
}

describe('Field, Fieldset and Form: the idioms before the primitive', () => {
  it('labels and describes the control, and names the error once it shows', async () => {
    const container = mount(() => email({ validationMode: 'onChange' }))
    await settle()
    const control = input(container)
    expect(byId(container, 'label')!.getAttribute('for')).toBe(control.id)
    expect(control.getAttribute('aria-describedby')).toBe(byId(container, 'description')!.id)
    expect(byId(container, 'error')).toBe(null)
    await type(control, 'a')
    await type(control, '')
    const error = byId(container, 'error')!
    expect(error.textContent).toBe(control.validationMessage)
    expect(control.getAttribute('aria-describedby')!.split(' ')).toContain(error.id)
    expect(byId(container, 'root')!.hasAttribute('data-invalid')).toBe(true)
    expect(control.getAttribute('aria-invalid')).toBe('true')
  })

  it('runs `validate`, shows each message, and validates from `actionsRef` and the ref', async () => {
    const actionsRef = { current: null as { validate(): void } | null }
    const field = ref<{ validate(): void } | null>(null)
    const container = mount(() =>
      h(
        Field.Root,
        {
          ref: field,
          name: 'email',
          actionsRef,
          validate: () => ['Too short', 'No digit'],
        },
        () => [h(Field.Control), h(Field.Error, { 'data-testid': 'error' })],
      ),
    )
    await settle()
    expect(byId(container, 'error')).toBe(null)
    actionsRef.current!.validate()
    await settle()
    const items = [...byId(container, 'error')!.querySelectorAll('li')].map((li) => li.textContent)
    expect(items).toEqual(['Too short', 'No digit'])
    expect(typeof field.value!.validate).toBe('function')
  })

  it('validates an async `validate` and shows a single message as text', async () => {
    const container = mount(() =>
      h(
        Field.Root,
        { name: 'email', validationMode: 'onChange', validate: async () => 'Taken' },
        () => [h(Field.Control, { defaultValue: 'x' }), h(Field.Error, { 'data-testid': 'error' })],
      ),
    )
    await settle()
    await type(input(container), 'xy')
    await new Promise((resolve) => setTimeout(resolve, 20))
    await settle()
    expect(byId(container, 'error')!.textContent).toBe('Taken')
  })

  it('takes `invalid`, `dirty` and `touched` as controlled props', async () => {
    const on = ref(true)
    const container = mount(() => email({ invalid: on.value, dirty: on.value, touched: on.value }))
    await settle()
    const root = byId(container, 'root')!
    expect(root.hasAttribute('data-invalid')).toBe(true)
    expect(root.hasAttribute('data-dirty')).toBe(true)
    expect(root.hasAttribute('data-touched')).toBe(true)
    on.value = false
    await settle()
    expect(root.hasAttribute('data-invalid')).toBe(false)
    expect(root.hasAttribute('data-dirty')).toBe(false)
    expect(root.hasAttribute('data-touched')).toBe(false)
  })

  it('tracks touched, dirty, filled and focused from the control', async () => {
    const container = mount(() => email())
    await settle()
    const root = byId(container, 'root')!
    const control = input(container)
    control.focus()
    await settle()
    expect(root.hasAttribute('data-focused')).toBe(true)
    await type(control, 'a')
    expect(root.hasAttribute('data-filled')).toBe(true)
    expect(root.hasAttribute('data-dirty')).toBe(true)
    control.blur()
    await settle()
    expect(root.hasAttribute('data-touched')).toBe(true)
    expect(root.hasAttribute('data-focused')).toBe(false)
  })

  it('calls `className`, `style` and `render` with the state, and sets refs', async () => {
    const root = ref<{ $el: HTMLElement } | null>(null)
    const label = ref<{ $el: HTMLElement } | null>(null)
    const container = mount(() =>
      h(
        Field.Root,
        {
          ref: root,
          disabled: true,
          className: (state: { disabled: boolean }) => (state.disabled ? 'off' : 'on'),
          style: (state: { disabled: boolean }) => ({ opacity: state.disabled ? 0.5 : 1 }),
        },
        () => [
          h(
            Field.Label,
            {
              ref: label,
              render: (props: Record<string, unknown>, state: { disabled: boolean }) =>
                h('label', { ...props, 'data-state': String(state.disabled) }),
            },
            () => 'Email',
          ),
          h(Field.Control),
        ],
      ),
    )
    await settle()
    const element = container.firstElementChild as HTMLElement
    expect(root.value!.$el).toBe(element)
    expect(element.className).toBe('off')
    expect(element.style.opacity).toBe('0.5')
    expect(label.value!.$el).toBe(container.querySelector('label'))
    expect(container.querySelector('label')!.getAttribute('data-state')).toBe('true')
    expect(input(container).disabled).toBe(true)
  })

  it('renders a part as the `render` element and a non-native label that focuses the control', async () => {
    const container = mount(() =>
      h(Field.Root, null, () => [
        h(
          Field.Label,
          { nativeLabel: false, render: h('span'), 'data-testid': 'label' },
          () => 'N',
        ),
        h(Field.Description, { render: h('section'), 'data-testid': 'description' }, () => 'D'),
        h(Field.Control),
      ]),
    )
    await settle()
    const label = byId(container, 'label')!
    expect(label.tagName).toBe('SPAN')
    expect(label.hasAttribute('for')).toBe(false)
    expect(byId(container, 'description')!.tagName).toBe('SECTION')
    label.click()
    await settle()
    expect(document.activeElement).toBe(input(container))
  })

  it('gives `Field.Validity` the validity and an `Item` its own label and disabled state', async () => {
    const container = mount(() =>
      h(Field.Root, { invalid: true }, () => [
        h(Field.Item, { disabled: true, 'data-testid': 'item' }, () =>
          h(Field.Label, { 'data-testid': 'label' }, () => 'Item'),
        ),
        h(Field.Validity, null, {
          default: (validity: { validity: { valid: boolean | null } }) =>
            h('span', { 'data-testid': 'validity' }, String(validity.validity.valid)),
        }),
      ]),
    )
    await settle()
    expect(byId(container, 'validity')!.textContent).toBe('false')
    expect(byId(container, 'item')!.hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'label')!.hasAttribute('data-disabled')).toBe(true)
  })

  it('shows an Error with `match` and with `true`, and custom children', async () => {
    const container = mount(() =>
      h(Field.Root, { name: 'email' }, () => [
        h(Field.Control, { required: true }),
        h(Field.Error, { match: true, 'data-testid': 'always' }, () => 'Always'),
        h(Field.Error, { match: 'valueMissing', 'data-testid': 'missing' }),
      ]),
    )
    await settle()
    expect(byId(container, 'always')!.textContent).toBe('Always')
    expect(byId(container, 'missing')).toBe(null)
  })

  it('names the fieldset by its legend and disables its fields, nested ones too', async () => {
    const container = mount(() =>
      h(Fieldset.Root, { disabled: true, 'data-testid': 'outer' }, () =>
        h(Fieldset.Root, { 'data-testid': 'inner' }, () => [
          h(Fieldset.Legend, { 'data-testid': 'legend' }, () => 'Billing'),
          h(Field.Root, { 'data-testid': 'field' }, () => h(Field.Control)),
        ]),
      ),
    )
    await settle()
    const inner = byId(container, 'inner')!
    expect(inner.getAttribute('aria-labelledby')).toBe(byId(container, 'legend')!.id)
    expect(inner.hasAttribute('disabled')).toBe(true)
    expect(byId(container, 'legend')!.hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'field')!.hasAttribute('data-disabled')).toBe(true)
    expect(input(container).disabled).toBe(true)
  })

  it('stops a submit with an invalid field and focuses it, then submits the values', async () => {
    const onSubmit = vi.fn()
    const onFormSubmit = vi.fn()
    const container = mount(() => h(Form, { onSubmit, onFormSubmit }, () => email()))
    await settle()
    const form = container.querySelector('form')!
    expect(form.noValidate).toBe(true)
    await submit(form)
    expect(onSubmit).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(input(container))
    await type(input(container), 'a@b.c')
    await submit(form)
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0][0].currentTarget ?? form).toBe(form)
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ email: 'a@b.c' })
    expect(onFormSubmit.mock.calls[0][1].reason).toBe('none')
  })

  it('submits natively with the Field name when `onFormSubmit` is absent', async () => {
    const container = mount(() => h(Form, null, () => email({}, false)))
    await settle()
    await type(input(container), 'a@b.c')
    const form = container.querySelector('form')!
    expect(new FormData(form).get('email')).toBe('a@b.c')
    const event = new Event('submit', { bubbles: true, cancelable: true })
    form.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
  })

  it('shows external `errors` until the field changes, follows a new `errors`, and validates from `actionsRef`', async () => {
    const actionsRef = { current: null as { validate(name?: string): void } | null }
    const errors = ref<Record<string, string>>({ email: 'Taken' })
    const container = mount(() =>
      h(Form, { errors: errors.value, actionsRef }, () => email({ validationMode: 'onChange' })),
    )
    await settle()
    expect(byId(container, 'error')!.textContent).toBe('Taken')
    await type(input(container), 'b@c.d')
    expect(byId(container, 'error')).toBe(null)
    errors.value = { email: 'Again' }
    await settle()
    expect(byId(container, 'error')!.textContent).toBe('Again')
    await type(input(container), '')
    expect(byId(container, 'error')!.textContent).toBe(input(container).validationMessage)
    actionsRef.current!.validate('email')
    await settle()
    expect(byId(container, 'error')!.textContent).toBe(input(container).validationMessage)
  })

  it('focuses the first invalid field when external errors arrive after a submit', async () => {
    const errors = ref<Record<string, string>>({})
    const container = mount(() =>
      h(
        Form,
        {
          errors: errors.value,
          onSubmit: (event: Event) => {
            event.preventDefault()
            errors.value = { email: 'Taken' }
          },
        },
        () => [email({}, false), h('button', { type: 'submit', 'data-testid': 'submit' }, 'Send')],
      ),
    )
    await settle()
    const submitButton = byId(container, 'submit')!
    submitButton.focus()
    submitButton.click()
    await settle()
    expect(document.activeElement).toBe(input(container))
    expect(byId(container, 'error')!.textContent).toBe('Taken')
  })

  it('exposes `validate` and `element` on the Form and keeps an author `noValidate`', async () => {
    const form = ref<{ validate(): void; element: { current: HTMLFormElement | null } } | null>(
      null,
    )
    const container = mount(() => h(Form, { ref: form, noValidate: false }))
    await settle()
    expect(typeof form.value!.validate).toBe('function')
    expect(form.value!.element.current).toBe(container.querySelector('form'))
    expect(container.querySelector('form')!.noValidate).toBe(false)
  })

  it('takes `Field.Control` as an input: value, `v-model:value`, `valueChange`, disabled, name', async () => {
    const value = ref('start')
    const changes: [string, string][] = []
    const container = mount(() =>
      h(Field.Root, { name: 'email' }, () => [
        h(Field.Control, {
          value: value.value,
          'onUpdate:value': (next: string) => (value.value = next),
          onValueChange: (next: string, details: { reason: string }) =>
            changes.push([next, details.reason]),
        }),
      ]),
    )
    await settle()
    expect(input(container).value).toBe('start')
    expect(input(container).name).toBe('email')
    await type(input(container), 'typed')
    expect(changes).toEqual([['typed', 'none']])
    expect(value.value).toBe('typed')
    expect(input(container).value).toBe('typed')
  })

  it('takes a Control `defaultValue`, `disabled`, `id`, `name` and `autoFocus`', async () => {
    const container = mount(() => [
      h(Field.Root, null, () => [
        h(Field.Label, { 'data-testid': 'label' }, () => 'L'),
        h(Field.Control, { defaultValue: 'd', id: 'mine', name: 'own', autoFocus: true }),
      ]),
      h(Field.Root, null, () => h(Field.Control, { disabled: true, 'data-testid': 'off' })),
    ])
    await settle()
    const first = container.querySelector('input')!
    expect(first.value).toBe('d')
    expect(first.id).toBe('mine')
    expect(first.name).toBe('own')
    expect(byId(container, 'off')!.hasAttribute('disabled')).toBe(true)
    expect(document.activeElement).toBe(first)
    expect(byId(container, 'label')!.getAttribute('for')).toBe('mine')
  })

  it('exposes `unstable_useHasFieldRoot`', async () => {
    const seen: boolean[] = []
    mount(() => [h(Probe, { seen }), h(Field.Root, null, () => h(Probe, { seen }))])
    await settle()
    expect(seen).toEqual([false, true])
  })

  it('renders on the server, and hydrates with no warning', async () => {
    const html = await renderToString(createSSRApp({ render: serverTree }))
    expect(html).toMatch(/data-invalid[ >=]/)
    expect(html).toContain('Taken')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render: serverTree })
    app.mount(container)
    await settle()
    expect(container.querySelector('fieldset')!.getAttribute('aria-labelledby')).toBe(
      container.querySelector('fieldset > div')!.id,
    )
    app.unmount()
    container.remove()
  })
})
