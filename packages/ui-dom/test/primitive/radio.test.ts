// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { FieldControlLink } from '../../src/primitive/fieldControl'
import type { FieldControlInput } from '../../src/primitive/fieldControl'
import { mount } from './mount'

async function loadRadio() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/radio')
  return { ...k, kernel, ...module }
}

type Parent = import('../../src/radio').RadioParent

const click = () => new MouseEvent('click', { bubbles: true, cancelable: true })

function fakeField() {
  return {
    disabled: false,
    name: undefined,
    state: { touched: false, dirty: false, valid: null, filled: false, focused: false },
    validityData: { initialValue: null },
    validationMode: 'onBlur',
    focusOwnerRef: { current: null },
    validation: { change: vi.fn(), commit: vi.fn(), inputRef: { current: null as unknown } },
    registerFieldControl: vi.fn(),
    setFocused: vi.fn(),
    setFilled: vi.fn(),
    setDirty: vi.fn(),
    setTouched: vi.fn(),
  }
}

describe('radioPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadRadio>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadRadio()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  const create = (options: Record<string, unknown> = {}, env?: 'server' | 'browser') =>
    s.kernel.createInstance(s.radioPrimitive, { host: s.testHost.host(env), options })
  const api = (instance: ReturnType<typeof create>) =>
    instance.api as import('../../src/radio').RadioApi
  const group = (parent: Partial<Parent> = {}): Parent => ({
    ...s.NO_RADIO_PARENT,
    grouped: true,
    ...parent,
  })
  const dom = (instance: ReturnType<typeof create>, indicator: Record<string, unknown> = {}) => {
    const parts = {
      root: mount(instance, 'root'),
      indicator: mount(instance, 'indicator', { props: indicator }),
      input: mount(instance, 'input', { tag: 'input' }),
    }
    unmounts.push(...Object.values(parts).map((part) => part.unmount))
    return parts
  }

  it('has a root, an Indicator and the hidden input, the Indicator a capability slot', () => {
    expect(s.radioTags).toEqual({ root: 'span', indicator: 'span' })
    const { root, indicator, input } = s.radioPrimitive.slots
    expect(root.names).toEqual(
      expect.arrayContaining([
        'role',
        'aria-checked',
        'data-composite-item-active',
        'tabindex',
        'aria-disabled',
        'aria-invalid',
        'data-checked',
        'data-unchecked',
        'data-readonly',
        'data-required',
        'aria-labelledby',
        'aria-describedby',
      ]),
    )
    expect(indicator.names).toEqual(
      expect.arrayContaining(['data-checked', 'data-starting-style', 'data-ending-style']),
    )
    expect(input.names).toEqual(
      expect.arrayContaining(['type', 'name', 'value', 'checked', 'form', 'readonly', 'required']),
    )
    expect(Object.keys(indicator.props)).toEqual(['keepMounted'])
    expect(Object.keys(s.radioPrimitive.options)).toEqual([
      'value',
      'id',
      'disabled',
      'readOnly',
      'required',
      'nativeButton',
    ])
    expect(s.radioPrimitive.capabilities.radioParent).toEqual({
      name: 'radioParent',
      slots: ['indicator'],
    })
  })

  it.each([
    { name: 'checked in a group', value: 'a', parent: { checkedValue: 'a' }, checked: true },
    { name: 'unchecked in a group', value: 'a', parent: { checkedValue: 'b' }, checked: false },
    { name: 'alone with the empty value', value: '', parent: undefined, checked: true },
    { name: 'alone with a value', value: 'a', parent: undefined, checked: false },
  ])('renders a radio $name on the server', ({ value, parent, checked }) => {
    const instance = create({ value }, 'server')
    if (parent) api(instance).setParent(group({ ...parent, name: 'letter' }))
    const root = s.testHost.render(instance, 'root')
    const indicator = s.testHost.render(instance, 'indicator')
    const kept = s.testHost.render(instance, 'indicator', { keepMounted: true })
    const input = s.testHost.render(instance, 'input')
    expect(root.result.attrs['aria-checked']).toBe(String(checked))
    expect(root.result.attrs['data-composite-item-active']).toBe(checked ? '' : undefined)
    expect(indicator.result.present).toBe(checked)
    expect(kept.result.present).toBe(true)
    expect(kept.result.attrs['data-starting-style']).toBe(undefined)
    expect(input.result.attrs.checked).toBe(checked ? '' : undefined)
    expect(input.result.attrs.value).toBe(value)
    expect(input.result.attrs.name).toBe(parent ? 'letter' : undefined)
    expect(root.result.state).toEqual({
      checked,
      disabled: false,
      readOnly: false,
      required: false,
      touched: false,
      dirty: false,
      valid: null,
      filled: false,
      focused: false,
    })
  })

  it('sets the group value on a press, touches the Field, and skips both when canceled', () => {
    const setCheckedValue = vi.fn()
    const setFieldTouched = vi.fn()
    const instance = create({ value: 'a' })
    api(instance).setParent(group({ setCheckedValue, setFieldTouched }))
    const { root } = dom(instance)
    root.element.dispatchEvent(click())
    expect(setCheckedValue).toHaveBeenCalledTimes(1)
    expect(setCheckedValue.mock.calls[0][0]).toBe('a')
    expect(setCheckedValue.mock.calls[0][1].reason).toBe('none')
    expect(setCheckedValue.mock.calls[0][1].event.type).toBe('click')
    expect(setFieldTouched).toHaveBeenCalledWith(true)

    const canceling = create({ value: 'b' })
    const touched = vi.fn()
    api(canceling).setParent(
      group({ setCheckedValue: (_, details) => details.cancel(), setFieldTouched: touched }),
    )
    dom(canceling).root.element.dispatchEvent(click())
    expect(touched).not.toHaveBeenCalled()
  })

  it.each([
    { name: 'disabled', options: { disabled: true }, parent: {} },
    { name: 'in a disabled group', options: {}, parent: { disabled: true } },
    { name: 'read-only', options: { readOnly: true }, parent: {} },
    { name: 'in a disabled Field.Item', options: {}, parent: { itemDisabled: true } },
  ])('ignores a press while $name', ({ options, parent }) => {
    const setCheckedValue = vi.fn()
    const instance = create({ value: 'a', ...options })
    api(instance).setParent(group({ setCheckedValue, ...parent }))
    dom(instance).root.element.dispatchEvent(click())
    expect(setCheckedValue).not.toHaveBeenCalled()
  })

  it('puts back the sibling the browser unchecked when the group does not apply the change', async () => {
    const parent = group({
      checkedValue: 'a',
      name: 'letters',
      setCheckedValue: (_, details) => details.cancel(),
    })
    const inputs = ['a', 'b'].map((value) => {
      const instance = create({ value })
      api(instance).setParent(parent)
      const { input } = dom(instance)
      ;(input.element as HTMLInputElement).type = 'radio'
      return input.element as HTMLInputElement
    })
    expect(inputs.map((input) => input.checked)).toEqual([true, false])
    inputs[1].click()
    expect(inputs.map((input) => input.checked)).toEqual([true, false])
    await Promise.resolve()
    expect(inputs.map((input) => input.checked)).toEqual([true, false])
  })

  it('starts each click in one task from the value the previous one set, in a controlled group', () => {
    const changes: unknown[] = []
    const instances = ['a', 'b', 'c'].map((value) => create({ value }))
    const parent = (checkedValue: unknown): Parent =>
      group({
        checkedValue,
        name: 'letters',
        setCheckedValue: (value) => {
          changes.push(value)
          for (const instance of instances) api(instance).setParent(parent(value))
        },
      })
    const inputs = instances.map((instance) => {
      api(instance).setParent(parent('a'))
      const input = dom(instance).input.element as HTMLInputElement
      input.type = 'radio'
      return input
    })
    for (const index of [1, 1, 2, 1]) inputs[index].click()
    expect(changes).toEqual(['b', 'c', 'b'])
    expect(inputs.map((input) => input.checked)).toEqual([false, true, false])
  })

  it('evaluates each part once per change of the group value, and none for an equal one', () => {
    const instance = create({ value: 'a' })
    const parent = group({ checkedValue: 'b' })
    api(instance).setParent(parent)
    const root = s.testHost.render(instance, 'root')
    const indicator = s.testHost.render(instance, 'indicator', { keepMounted: true })
    const input = s.testHost.render(instance, 'input')
    const counts = () => [root.renders, indicator.renders, input.renders]
    const before = counts()
    api(instance).setParent({ ...parent })
    expect(counts()).toEqual(before)
    api(instance).setParent({ ...parent, checkedValue: 'a' })
    expect(counts()).toEqual(before.map((n) => n + 1))
    expect(root.result.attrs['aria-checked']).toBe('true')
  })

  it('enters the Indicator on a check once bound, and leaves it on an uncheck', async () => {
    vi.stubGlobal('BASE_UI_ANIMATIONS_DISABLED', true)
    const instance = create({ value: 'a' })
    api(instance).setParent(group({ checkedValue: 'b' }))
    const { indicator } = dom(instance)
    expect(indicator.element.isConnected).toBe(false)
    api(instance).setParent(group({ checkedValue: 'a' }))
    expect(indicator.element.isConnected).toBe(true)
    expect(indicator.element.hasAttribute('data-starting-style')).toBe(true)
    await new Promise((resolve) => requestAnimationFrame(resolve))
    expect(indicator.element.hasAttribute('data-starting-style')).toBe(false)
    api(instance).setParent(group({ checkedValue: 'b' }))
    expect(indicator.element.isConnected).toBe(false)
  })

  const link = (instance: ReturnType<typeof create>, field: ReturnType<typeof fakeField>) => {
    const control = new FieldControlLink(instance)
    const params = control.prepare({
      value: s.radioPrimitive.capabilities.fieldControl.value(instance.state, instance.options),
      id: 'base',
      controlId: undefined,
      name: undefined,
      disabled: undefined,
      labelledBy: undefined,
      ariaLabel: undefined,
      field,
      labelable: {
        controlId: undefined,
        labelId: undefined,
        registerControlId: undefined,
        resetControlId() {},
        getDescriptionProps: () => ({}),
      },
      form: { clearErrors: vi.fn() },
    } satisfies FieldControlInput)
    control.write(params)
    control.sync(params)
    return control
  }

  it('registers the hidden input with the group and, in a group, the Field', () => {
    const released = { group: vi.fn(), field: vi.fn() }
    const registerInputRef = vi.fn(() => released.group)
    const instance = create({ value: 'a' })
    api(instance).setParent(group({ registerInputRef }))
    const { root, input } = dom(instance)
    const field = fakeField()
    const registerInput = vi.fn(() => released.field)
    const fieldControl = link(instance, {
      ...field,
      validation: { ...field.validation, registerInput },
    })
    expect(registerInputRef).toHaveBeenCalledWith(input.element)
    expect(registerInput).toHaveBeenCalledTimes(1)
    const [element, registration] = registerInput.mock.calls[0] as unknown as [
      HTMLInputElement,
      { controlRef: { current: unknown }; value: unknown },
    ]
    expect(element).toBe(input.element)
    expect(registration.controlRef.current).toBe(root.element)
    expect(registration.value).toBe(undefined)
    fieldControl.dispose()
    input.unmount()
    expect(released.group).toHaveBeenCalledTimes(1)
    expect(released.field).toHaveBeenCalledTimes(1)

    const alone = create({ value: 'a' })
    dom(alone)
    const outside = vi.fn()
    link(alone, { ...field, validation: { ...field.validation, registerInput: outside } })
    expect(outside).not.toHaveBeenCalled()
  })

  it('leaves the Field to the group: no registration, filled once checked, no input ref', () => {
    const instance = create({ value: 'a' })
    api(instance).setParent(group({ checkedValue: 'a' }))
    const { input } = dom(instance)
    const field = fakeField()
    field.validation.inputRef.current = input.element
    const control = link(instance, field)
    expect(field.registerFieldControl.mock.calls.every(([, registration]) => !registration)).toBe(
      true,
    )
    expect(field.setFilled).toHaveBeenCalledWith(true)
    expect(field.validation.inputRef.current).toBe(null)
    control.focused(true)
    expect(field.setFocused).toHaveBeenLastCalledWith(true)
    control.blurred()
    expect(field.setTouched).not.toHaveBeenCalled()
    expect(field.validation.commit).not.toHaveBeenCalled()
    expect(field.setFocused).toHaveBeenCalledTimes(1)
    api(instance).setParent(s.NO_RADIO_PARENT)
    control.blurred()
    expect(field.setFocused).toHaveBeenLastCalledWith(false)
  })
})
