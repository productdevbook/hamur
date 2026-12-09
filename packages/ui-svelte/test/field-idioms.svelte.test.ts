import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import FieldAuditFixture from './fixtures/FieldAuditFixture.svelte'
import FieldHasRootFixture from './fixtures/FieldHasRootFixture.svelte'

class Actions<T> {
  current: T | null = null
}

const apps: Record<string, any>[] = []
const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
beforeEach(() => {
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
})
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await tick()
}

async function render(props: Record<string, any> = {}, Component: any = FieldAuditFixture) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props })
  apps.push(mount(Component, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid=${id}]`)
  return {
    container,
    current,
    get,
    control: () => get('control') as HTMLInputElement,
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async type(text: string, id = 'control') {
      const input = get(id) as HTMLInputElement
      input.focus()
      input.value = text
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await settle()
    },
    async blur(id = 'control') {
      const input = get(id) as HTMLInputElement
      input.focus()
      input.blur()
      await settle()
    },
  }
}

describe('Field: labels, descriptions and errors', () => {
  it('names the control through the label and joins the description to it', async () => {
    const view = await render()
    const label = view.get('label')!
    expect(label.tagName).toBe('LABEL')
    expect(label.getAttribute('for')).toBe(view.control().id)
    expect(view.get('description')!.id).not.toBe('')
    expect(view.control().getAttribute('aria-describedby')).toContain(view.get('description')!.id)
  })

  it('takes the author ids of the label, the description and the control', async () => {
    const view = await render({
      label: { id: 'my-label' },
      description: { id: 'my-description' },
      control: { id: 'my-control' },
    })
    expect(view.get('label')!.id).toBe('my-label')
    expect(view.get('label')!.getAttribute('for')).toBe('my-control')
    expect(view.control().id).toBe('my-control')
    expect(view.control().getAttribute('aria-describedby')).toContain('my-description')
  })

  it('shows the error with aria-invalid and data-invalid once the field is invalid', async () => {
    const view = await render({ root: { invalid: true }, error: { match: true } })
    expect(view.get('error')).not.toBeNull()
    expect(view.control().getAttribute('aria-invalid')).toBe('true')
    expect(view.get('root')!.hasAttribute('data-invalid')).toBe(true)
    expect(view.control().getAttribute('aria-describedby')).toContain(view.get('error')!.id)
  })

  it('renders no error while the field is valid, and the error children when given', async () => {
    const view = await render()
    expect(view.get('error')).toBeNull()
    const custom = await render({ error: { match: true } })
    expect(custom.container.querySelector('[data-testid=error]')).not.toBeNull()
  })
})

describe('Field: validation', () => {
  it('shows a custom validate message after the blur in the onBlur mode', async () => {
    const validate = vi.fn((value: unknown) => (value === 'bad' ? 'Not allowed' : null))
    const view = await render({ root: { validate, validationMode: 'onBlur' } })
    await view.type('bad')
    await view.blur()
    expect(validate).toHaveBeenCalled()
    expect(view.get('error')!.textContent).toBe('Not allowed')
    expect(view.control().getAttribute('aria-invalid')).toBe('true')
    expect(view.get('root')!.hasAttribute('data-invalid')).toBe(true)
  })

  it('lists several messages', async () => {
    const view = await render({
      root: { validate: () => ['One', 'Two'], validationMode: 'onBlur' },
    })
    await view.type('x')
    await view.blur()
    const items = view.get('error')!.querySelectorAll('li')
    expect([...items].map((item) => item.textContent)).toEqual(['One', 'Two'])
  })

  it('accepts an async validate', async () => {
    const view = await render({
      root: { validate: async () => 'Later', validationMode: 'onBlur' },
    })
    await view.type('x')
    await view.blur()
    expect(view.get('error')!.textContent).toBe('Later')
  })

  it('validates on change in the onChange mode and clears the error once valid', async () => {
    const view = await render({
      root: {
        validate: (value: unknown) => (value === 'bad' ? 'Nope' : null),
        validationMode: 'onChange',
        validationDebounceTime: 0,
      },
    })
    await view.type('bad')
    expect(view.get('error')!.textContent).toBe('Nope')
    await view.type('good')
    expect(view.get('error')).toBeNull()
  })

  it('validates now through actionsRef', async () => {
    const validate = vi.fn(() => 'Required')
    const actionsRef = new Actions<{ validate(): void }>()
    const view = await render({ root: { validate, actionsRef } })
    expect(actionsRef.current).not.toBeNull()
    actionsRef.current!.validate()
    await settle()
    expect(view.get('error')!.textContent).toBe('Required')
  })

  it('exposes runValidation on the root instance', async () => {
    const validate = vi.fn(() => 'Required')
    let instance: any
    const container = document.createElement('div')
    document.body.append(container)
    apps.push(
      mount(FieldAuditFixture, {
        target: container,
        props: {
          root: { validate },
          get rootInstance() {
            return instance
          },
          set rootInstance(value: any) {
            instance = value
          },
        },
      }),
    )
    await settle()
    expect(typeof instance.runValidation).toBe('function')
    instance.runValidation()
    await settle()
    expect(validate).toHaveBeenCalled()
    expect(container.querySelector('[data-testid=error]')!.textContent).toBe('Required')
  })

  it('follows controlled invalid, dirty and touched', async () => {
    const view = await render({ root: { invalid: false, dirty: false, touched: false } })
    const root = view.get('root')!
    expect(root.hasAttribute('data-dirty')).toBe(false)
    await view.type('a')
    expect(root.hasAttribute('data-dirty')).toBe(false)
    await view.update({ root: { invalid: true, dirty: true, touched: true } })
    expect(root.hasAttribute('data-invalid')).toBe(true)
    expect(root.hasAttribute('data-dirty')).toBe(true)
    expect(root.hasAttribute('data-touched')).toBe(true)
  })

  it('reports focused, filled, dirty and touched from the control', async () => {
    const view = await render()
    const root = view.get('root')!
    view.control().focus()
    await settle()
    expect(root.hasAttribute('data-focused')).toBe(true)
    await view.type('abc')
    expect(root.hasAttribute('data-filled')).toBe(true)
    expect(root.hasAttribute('data-dirty')).toBe(true)
    await view.blur()
    expect(root.hasAttribute('data-touched')).toBe(true)
    expect(root.hasAttribute('data-focused')).toBe(false)
  })

  it('gives Field.Validity the validity data', async () => {
    const view = await render({
      root: { validate: () => 'Bad', validationMode: 'onBlur' },
    })
    expect(view.get('validity')!.getAttribute('data-error')).toBe('')
    await view.type('x')
    await view.blur()
    expect(view.get('validity')!.getAttribute('data-error')).toBe('Bad')
    expect(view.get('validity')!.getAttribute('data-valid')).toBe('false')
  })

  it('matches an error by ValidityState key', async () => {
    const view = await render({
      control: { required: true },
      error: { match: 'valueMissing' },
      root: { validationMode: 'onBlur' },
    })
    await view.type('x')
    await view.type('')
    await view.blur()
    expect(view.get('error')).not.toBeNull()
    await view.type('ok')
    await view.blur()
    expect(view.get('error')).toBeNull()
  })
})

describe('Field: parts', () => {
  it('writes class and style as functions of the state', async () => {
    const view = await render({
      root: {
        class: (state: any) => (state.disabled ? 'off' : 'on'),
        style: (state: any) => ({ opacity: state.disabled ? '0.5' : '1' }),
      },
    })
    expect(view.get('root')!.className).toBe('on')
    expect(view.get('root')!.style.opacity).toBe('1')
    await view.update({
      root: {
        disabled: true,
        class: (state: any) => (state.disabled ? 'off' : 'on'),
        style: (state: any) => ({ opacity: state.disabled ? '0.5' : '1' }),
      },
    })
    expect(view.get('root')!.className).toBe('off')
    expect(view.get('root')!.style.opacity).toBe('0.5')
  })

  it('binds the root and the control refs', async () => {
    const view = await render()
    expect(view.get('root')!.tagName).toBe('DIV')
    expect(view.control().tagName).toBe('INPUT')
  })

  it('renders a non-native label that focuses the control on click', async () => {
    const view = await render({ variant: 'render' })
    const label = view.get('label')!
    expect(label.tagName).toBe('SPAN')
    expect(label.getAttribute('data-seen')).toBe('false')
    label.click()
    await settle()
    expect(document.activeElement).toBe(view.control())
  })

  it('disables the control and the parts with the root', async () => {
    const view = await render({ root: { disabled: true } })
    expect(view.control().disabled).toBe(true)
    expect(view.get('label')!.hasAttribute('data-disabled')).toBe(true)
    expect(view.get('description')!.hasAttribute('data-disabled')).toBe(true)
  })

  it('takes Field.Item disabled on itself, its label and its description', async () => {
    const view = await render({ variant: 'item', item: { disabled: true } })
    expect(view.get('item')!.hasAttribute('data-disabled')).toBe(true)
    expect(view.get('label')!.hasAttribute('data-disabled')).toBe(true)
    expect(view.get('description')!.hasAttribute('data-disabled')).toBe(true)
    const enabled = await render({ variant: 'item' })
    expect(enabled.get('item')!.hasAttribute('data-disabled')).toBe(false)
  })

  it('reports whether a Field.Root is above', async () => {
    const outside = await render({}, FieldHasRootFixture)
    expect(outside.get('has')!.textContent).toBe('false')
    const inside = await render({ inside: true }, FieldHasRootFixture)
    expect(inside.container.querySelector('[data-testid=has]')!.textContent).toBe('true')
  })
})

describe('Field.Control', () => {
  it('shows value and defaultValue, calls onValueChange and follows bind:value', async () => {
    const onValueChange = vi.fn()
    const view = await render({ control: { defaultValue: 'start', onValueChange } })
    expect(view.control().value).toBe('start')
    await view.type('next')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('next')
    expect(onValueChange.mock.calls[0][1].reason).toBe('none')
  })

  it('follows bind:value', async () => {
    const bound = await render({ variant: 'bound', value: 'a' })
    expect(bound.control().value).toBe('a')
    await bound.type('b')
    expect(bound.current.value).toBe('b')
    await bound.update({ value: 'c' })
    expect(bound.control().value).toBe('c')
  })

  it('keeps a controlled value that the parent does not take', async () => {
    const view = await render({ control: { value: 'fixed', onValueChange: () => {} } })
    await view.type('other')
    expect(view.control().value).toBe('fixed')
  })

  it('takes name, id and disabled, and the Field name wins', async () => {
    const view = await render({ control: { name: 'own', id: 'my-id', disabled: true } })
    expect(view.control().name).toBe('email')
    expect(view.control().id).toBe('my-id')
    expect(view.control().disabled).toBe(true)
  })

  it('focuses itself with autofocus', async () => {
    const view = await render({ control: { autofocus: true } })
    await settle()
    expect(document.activeElement).toBe(view.control())
  })
})

describe('Fieldset', () => {
  it('is named by its legend and disables nested fields', async () => {
    const view = await render({ variant: 'fieldset' })
    expect(view.get('fieldset')!.tagName).toBe('FIELDSET')
    expect(view.get('fieldset')!.getAttribute('aria-labelledby')).toBe(view.get('legend')!.id)
    expect(view.control().disabled).toBe(false)
    await view.update({ fieldset: { disabled: true } })
    expect(view.get('fieldset')!.hasAttribute('data-disabled')).toBe(true)
    expect(view.get('legend')!.hasAttribute('data-disabled')).toBe(true)
    expect(view.get('inner')!.hasAttribute('data-disabled')).toBe(true)
    expect(view.get('field')!.hasAttribute('data-disabled')).toBe(true)
    expect(view.control().disabled).toBe(true)
  })
})

const submit = async (view: Awaited<ReturnType<typeof render>>) => {
  view.get('submit')!.click()
  await settle()
}

describe('Form', () => {
  it('stops an invalid submit and focuses the invalid field', async () => {
    const onsubmit = vi.fn()
    const view = await render({ variant: 'form', form: { onsubmit } })
    expect(view.get('form')!.hasAttribute('novalidate')).toBe(true)
    await submit(view)
    expect(onsubmit).not.toHaveBeenCalled()
    expect(view.get('error')).not.toBeNull()
    expect(document.activeElement).toBe(view.control())
  })

  it('calls onsubmit with the native event when valid, then onFormSubmit with the values', async () => {
    const onsubmit = vi.fn((event: SubmitEvent) => event.preventDefault())
    const onFormSubmit = vi.fn()
    const view = await render({ variant: 'form', form: { onsubmit, onFormSubmit } })
    await view.type('me@example.com')
    await submit(view)
    expect(onsubmit).toHaveBeenCalledTimes(1)
    expect(onsubmit.mock.calls[0][0]).toBeInstanceOf(Event)
    expect(onFormSubmit).toHaveBeenCalledTimes(1)
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ email: 'me@example.com', other: '' })
    expect(onFormSubmit.mock.calls[0][1].reason).toBe('none')
  })

  it('submits natively with the Field name when no handler is given', async () => {
    const view = await render({ variant: 'form' })
    await view.type('me@example.com')
    const data = new FormData(view.get('form') as HTMLFormElement)
    expect(data.get('email')).toBe('me@example.com')
  })

  it('shows external errors until the field changes, and takes a new errors prop', async () => {
    const view = await render({
      variant: 'form',
      form: { errors: { email: 'Server says no' } },
      error: { match: undefined },
    })
    expect(view.get('error')!.textContent).toBe('Server says no')
    await view.type('a@b.co')
    expect(view.get('error')).toBeNull()
    await view.update({ form: { errors: { email: 'Again' } } })
    expect(view.get('error')!.textContent).toBe('Again')
  })

  it('lets an author noValidate through', async () => {
    const view = await render({ variant: 'form', form: { noValidate: false } })
    expect(view.get('form')!.hasAttribute('novalidate')).toBe(false)
  })

  it('exposes validate on the instance and through actionsRef', async () => {
    const actionsRef = new Actions<{ validate(name?: string): void }>()
    let instance: any
    const container = document.createElement('div')
    document.body.append(container)
    apps.push(
      mount(FieldAuditFixture, {
        target: container,
        props: {
          variant: 'form',
          form: { actionsRef },
          get formInstance() {
            return instance
          },
          set formInstance(value: any) {
            instance = value
          },
        },
      }),
    )
    await settle()
    expect(typeof instance.validate).toBe('function')
    expect(actionsRef.current).not.toBeNull()
    instance.validate('email')
    await settle()
    expect(container.querySelector('[data-testid=error]')).not.toBeNull()
  })
})
