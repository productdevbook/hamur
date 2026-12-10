import { beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from './kernel'

async function loadInput() {
  const k = await loadKernel()
  const module = await import('../../src/input')
  const capabilities = await import('../../src/primitive/capabilities')
  return {
    ...k,
    inputPrimitive: module.inputPrimitive,
    tags: module.inputTags,
    FIELD_STATE: capabilities.FIELD_STATE,
  }
}

describe('inputPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadInput>>
  beforeAll(async () => {
    s = await loadInput()
  })

  const create = (options: Record<string, unknown> = {}, env?: 'server' | 'browser') =>
    s.kernel.createInstance(s.inputPrimitive, { host: s.testHost.host(env), options })

  it('has one slot, an input, whose attribute names are listed without `names`', () => {
    expect(s.tags).toEqual({ root: 'input' })
    expect(Object.keys(s.inputPrimitive.slots)).toEqual(['root', 'fieldLabel', 'fieldDescription'])
    const { root } = s.inputPrimitive.slots
    expect(new Set(root.names)).toEqual(
      new Set([
        'data-slot',
        'id',
        'aria-labelledby',
        'aria-describedby',
        'aria-invalid',
        'data-touched',
        'data-dirty',
        'data-filled',
        'data-focused',
        'data-valid',
        'data-invalid',
        'value',
        'name',
        'disabled',
        'data-disabled',
      ]),
    )
    const escapes = Object.values(root.attrs).filter(
      (entry) => typeof entry === 'object' && entry !== null && '~names' in entry,
    )
    expect(escapes).toEqual([])
    expect(root.bind).toHaveLength(1)
  })

  it('declares a controlled value and the native options', () => {
    expect(s.inputPrimitive.options).toMatchObject({
      id: { kind: 'id' },
      value: { kind: 'value', controlled: true, reasons: ['none'] },
      disabled: { kind: 'boolean', default: false },
      name: { kind: 'string' },
    })
    expect(s.inputPrimitive.capabilities.fieldControl).toMatchObject({
      slot: 'root',
      nativeValue: 'value',
    })
  })

  it.each([
    { name: 'no value', options: {}, value: undefined },
    { name: 'a default value', options: { defaultValue: 'a' }, value: 'a' },
    { name: 'a controlled value', options: { value: 'b', defaultValue: 'a' }, value: 'b' },
    { name: 'a number', options: { value: 5 }, value: '5' },
    { name: 'a null value', options: { value: null }, value: undefined },
  ])('renders the value attribute from $name', ({ options, value }) => {
    const root = s.testHost.render(create(options), 'root')
    expect(root.result.attrs.value).toBe(value)
  })

  it('gives the Field the controlled value only', () => {
    const { value } = s.inputPrimitive.capabilities.fieldControl as unknown as {
      value: (state: unknown, options: unknown) => unknown
    }
    const uncontrolled = create({ defaultValue: 'a' })
    expect(value(uncontrolled.state, uncontrolled.options)).toBe(undefined)
    const controlled = create({ value: 7 })
    expect(value(controlled.state, controlled.options)).toBe('7')
  })

  it('takes its name and disabled state from its Field', () => {
    const instance = create({ name: 'own' })
    const root = s.testHost.render(instance, 'root')
    expect(root.result.attrs).toMatchObject({ name: 'own', disabled: undefined })
    expect(root.result.state).toMatchObject({ disabled: false })
    instance.api.setField({ ...s.FIELD_STATE, name: 'field', disabled: true })
    expect(root.result.attrs).toMatchObject({
      name: 'field',
      disabled: '',
      'data-disabled': '',
    })
    expect(root.result.state).toMatchObject({ disabled: true })
  })

  it('renders the Field state as data attributes and part state', () => {
    const instance = create()
    const root = s.testHost.render(instance, 'root')
    instance.api.setField({
      ...s.FIELD_STATE,
      valid: false,
      touched: true,
      dirty: true,
      filled: true,
      focused: true,
      controlId: 'control',
    })
    expect(root.result.attrs).toMatchObject({
      id: 'control',
      'aria-invalid': 'true',
      'data-invalid': '',
      'data-valid': undefined,
      'data-touched': '',
      'data-dirty': '',
      'data-filled': '',
      'data-focused': '',
    })
    expect(root.result.state).toEqual({
      disabled: false,
      touched: true,
      dirty: true,
      valid: false,
      filled: true,
      focused: true,
    })
    instance.update({ disabled: true })
    expect(root.result.attrs['aria-invalid']).toBe(undefined)
  })

  it('runs onValueChange with the change, and reports a cancel', () => {
    const onValueChange = vi.fn()
    const instance = create({ onValueChange })
    const event = new Event('input')
    expect(instance.api.changeValue!('typed', event)).toBe(true)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('typed')
    expect(onValueChange.mock.calls[0][1]).toMatchObject({ reason: 'none', event })
    onValueChange.mockImplementation((_, details) => details.cancel())
    expect(instance.api.changeValue!('again', event)).toBe(false)
  })

  it('renders the same attributes on the server', () => {
    const root = s.testHost.render(create({ defaultValue: 'a', disabled: true }, 'server'), 'root')
    expect(root.result.attrs).toMatchObject({ value: 'a', disabled: '', 'data-disabled': '' })
  })

  it('evaluates the part once per change and not for an equal update', () => {
    const instance = create({ defaultValue: 'a' })
    const root = s.testHost.render(instance, 'root')
    expect(root.renders).toBe(1)
    instance.update({ defaultValue: 'b' })
    expect(root.renders).toBe(2)
    instance.update({ defaultValue: 'b' })
    expect(root.renders).toBe(2)
    instance.api.changeValue!('typed', new Event('input'))
    expect(root.renders).toBe(2)
  })
})
