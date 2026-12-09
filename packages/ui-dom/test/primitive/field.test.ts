// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadField() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const field = await import('../../src/field')
  const fieldset = await import('@hamur/ui-core/fieldset')
  const form = await import('@hamur/ui-core/form')
  return { ...k, kernel, ...field, ...fieldset, ...form }
}

type Loaded = Awaited<ReturnType<typeof loadField>>

const scope = (controlId = 'control') => {
  const ids: string[] = []
  return {
    ids,
    value: {
      controlId,
      labelId: undefined,
      setLabelId: vi.fn(),
      setMessageIds: (update: (current: string[]) => string[]) => {
        ids.splice(0, ids.length, ...update(ids))
      },
      getDescriptionProps: (props: Record<string, unknown>) => props,
    },
  }
}

describe('fieldPrimitive, fieldsetPrimitive and formPrimitive', () => {
  let s: Loaded
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadField()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
  })

  const create = (
    primitive: any,
    options: Record<string, unknown> = {},
    env?: 'server' | 'browser',
  ) => s.kernel.createInstance(primitive, { host: s.testHost.host(env), options })
  const field = (instance: ReturnType<typeof create>) =>
    instance.api as import('../../src/field').FieldApi
  const register = (instance: ReturnType<typeof create>, name = 'email', value = '') => {
    const control = document.createElement('input')
    document.body.append(control)
    const context = field(instance).context(instance.state, instance.options)
    context.registerFieldControl(Symbol('control'), {
      id: 'control',
      name,
      value,
      controlRef: { current: control },
    } as never)
    return control
  }

  it('has the Field, Fieldset and Form slots, props and tags', () => {
    expect(s.fieldTags).toEqual({
      root: 'div',
      label: 'label',
      description: 'p',
      error: 'div',
      item: 'div',
    })
    expect(s.fieldsetTags).toEqual({ root: 'fieldset', legend: 'div' })
    expect(s.formTags).toEqual({ root: 'form' })
    const { slots } = s.fieldPrimitive
    const state = [
      'data-disabled',
      'data-touched',
      'data-dirty',
      'data-valid',
      'data-invalid',
      'data-filled',
      'data-focused',
    ]
    expect(slots.root.names).toEqual(['data-slot', ...state])
    expect(slots.label.names).toEqual(['data-slot', ...state, 'id', 'for'])
    expect(slots.description.names).toEqual(['data-slot', ...state, 'id'])
    expect(slots.error.names).toEqual(['data-slot', ...state, 'id'])
    expect(Object.keys(slots.label.props)).toEqual([
      'key',
      'nativeLabel',
      'scope',
      'itemDisabled',
      'id',
    ])
    expect(Object.keys(slots.error.props)).toEqual(['key', 'match', 'scope', 'id'])
    expect(Object.keys(slots.item.props)).toEqual(['key', 'disabled'])
    expect(s.fieldsetPrimitive.slots.root.names).toEqual([
      'data-slot',
      'data-disabled',
      'aria-labelledby',
      'disabled',
    ])
  })

  it('renders the state attributes and the label `for` on the server, and no error while valid', () => {
    const instance = create(s.fieldPrimitive, { invalid: true, disabled: true }, 'server')
    const root = s.testHost.render(instance, 'root')
    const label = s.testHost.render(instance, 'label', { scope: scope('input-1').value })
    const error = s.testHost.render(instance, 'error', { match: 'valueMissing' })
    expect(root.result.attrs).toMatchObject({ 'data-invalid': '', 'data-disabled': '' })
    expect(label.result.attrs.for).toBe('input-1')
    expect(error.result.present).toBe(false)
    const valid = create(s.fieldPrimitive, {}, 'server')
    expect(s.testHost.render(valid, 'error', {}).result.present).toBe(false)
    expect(s.testHost.render(valid, 'error', { match: true }).result.present).toBe(true)
  })

  it('validates its control with `validate`, shows the error and names it in the scope', async () => {
    const instance = create(s.fieldPrimitive, {
      validate: (value: unknown) => (value ? null : 'Required'),
    })
    instance.hydrated()
    const messages = scope()
    const root = mount(instance, 'root', { tag: 'div' })
    const error = mount(instance, 'error', {
      tag: 'div',
      props: { scope: messages.value, id: 'error-1' },
    })
    unmounts.push(root.unmount, error.unmount)
    register(instance)
    expect(error.element.isConnected).toBe(false)
    field(instance).validate()
    await Promise.resolve()
    expect(root.element.hasAttribute('data-invalid')).toBe(true)
    expect(error.element.isConnected).toBe(true)
    expect(field(instance).errorMessage('error-1', undefined)).toBe('Required')
    expect(messages.ids).toEqual(['error-1'])
  })

  it('evaluates each part once per state change', () => {
    const instance = create(s.fieldPrimitive)
    const parts = [
      s.testHost.render(instance, 'root'),
      s.testHost.render(instance, 'label', { scope: scope().value }),
      s.testHost.render(instance, 'description', { scope: scope().value }),
      s.testHost.render(instance, 'item', {}),
    ]
    const counts = () => parts.map((part) => part.renders)
    const before = counts()
    field(instance).context(instance.state, instance.options).setTouched(true)
    expect(counts()).toEqual(before.map((n) => n + 1))
    field(instance).context(instance.state, instance.options).setFocused(true)
    expect(counts()).toEqual(before.map((n) => n + 2))
  })

  it('keeps the Field context while its values are equal', () => {
    const instance = create(s.fieldPrimitive, { name: 'email' })
    const first = field(instance).context(instance.state, instance.options)
    expect(field(instance).context(instance.state, instance.options)).toBe(first)
    first.setTouched(true)
    const next = field(instance).context(instance.state, instance.options)
    expect(next).not.toBe(first)
    expect(next.state.touched).toBe(true)
    expect(next.name).toBe('email')
  })

  it('names the fieldset by its legend and disables it with an enclosing one', () => {
    const instance = create(s.fieldsetPrimitive)
    instance.hydrated()
    const root = mount(instance, 'root', { tag: 'fieldset' })
    const legend = mount(instance, 'legend', { tag: 'div', props: { id: 'legend-1' } })
    unmounts.push(root.unmount, legend.unmount)
    expect(root.element.getAttribute('aria-labelledby')).toBe('legend-1')
    expect(root.element.hasAttribute('disabled')).toBe(false)
    legend.unmount()
    expect(root.element.hasAttribute('aria-labelledby')).toBe(false)
    const nested = create(s.fieldsetPrimitive, { parentDisabled: true })
    const api = nested.api as import('@hamur/ui-core/fieldset').FieldsetApi
    expect(api.context(nested.state, nested.options).disabled).toBe(true)
    const parts = mount(nested, 'legend', { tag: 'div' })
    unmounts.push(parts.unmount)
    expect(parts.element.hasAttribute('data-disabled')).toBe(true)
  })

  it('stops a submit with an invalid field and focuses it, and hands valid values over', () => {
    const onFormSubmit = vi.fn()
    const form = create(s.formPrimitive, { onFormSubmit })
    form.hydrated()
    const api = form.api as import('@hamur/ui-core/form').FormApi
    const root = mount(form, 'root', { tag: 'form' })
    unmounts.push(root.unmount)
    const instance = create(s.fieldPrimitive, {
      name: 'email',
      form: api.context(form.state, form.options),
      validate: (value: unknown) => (value ? null : 'Required'),
    })
    const control = register(instance)
    const onSubmit = vi.fn()
    const event = new Event('submit', { cancelable: true })
    api.submit(event, onSubmit)
    expect(event.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(control)
    expect(onSubmit).not.toHaveBeenCalled()
    expect(onFormSubmit).not.toHaveBeenCalled()
  })

  it('runs `onSubmit`, then hands the values to `onFormSubmit` and prevents the submit', () => {
    const onFormSubmit = vi.fn()
    const form = create(s.formPrimitive, { onFormSubmit })
    const api = form.api as import('@hamur/ui-core/form').FormApi
    const instance = create(s.fieldPrimitive, {
      name: 'email',
      form: api.context(form.state, form.options),
    })
    register(instance, 'email', 'a@b.c')
    const onSubmit = vi.fn()
    const event = new Event('submit', { cancelable: true })
    api.submit(event, onSubmit)
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ email: 'a@b.c' })
    expect(event.defaultPrevented).toBe(true)
  })

  it('clears an external error a field reports until the `errors` option changes', () => {
    const errors = { email: 'Taken', name: 'Short' }
    const form = create(s.formPrimitive, { errors })
    const api = form.api as import('@hamur/ui-core/form').FormApi
    const context = api.context(form.state, form.options)
    expect(context.errors).toBe(errors)
    context.clearErrors('email')
    expect(api.context(form.state, form.options).errors).toEqual({ name: 'Short' })
    form.update({ errors: { email: 'Again' } } as never)
    expect(api.context(form.state, form.options).errors).toEqual({ email: 'Again' })
  })
})
