// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { bindPart } from '../../src/primitive'
import { FieldControlLink, NativeControl } from '../../src/primitive/fieldControl'
import type { FieldControlInput } from '../../src/primitive/fieldControl'
import { mount } from './mount'

async function loadInput() {
  const k = await loadKernel()
  const { inputPrimitive } = await import('../../../ui-core/src/input')
  return { ...k, inputPrimitive }
}

function fakeField(initialValue: unknown = null) {
  return {
    disabled: false,
    name: undefined,
    state: { touched: false, dirty: false, valid: null, filled: false, focused: false },
    validityData: { initialValue },
    validationMode: 'onChange',
    focusOwnerRef: { current: null },
    validation: { change: vi.fn(), commit: vi.fn() },
    registerFieldControl: vi.fn(),
    setFocused: vi.fn(),
    setFilled: vi.fn(),
    setDirty: vi.fn(),
    setTouched: vi.fn(),
  }
}

function type(element: HTMLInputElement, value: string) {
  element.value = value
  return new Event('input', { cancelable: true })
}

describe('Input through bindPart and its FieldControlLink', () => {
  let s: Awaited<ReturnType<typeof loadInput>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadInput()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
  })

  const setup = (options: Record<string, unknown> = {}, field = fakeField()) => {
    const instance = s.kernel.createInstance(s.inputPrimitive, { host: s.testHost.host(), options })
    const root = mount(instance, 'root', { tag: 'input' })
    unmounts.push(root.unmount)
    const link = new FieldControlLink(instance)
    const form = {
      clearErrors: vi.fn(),
      elementRef: { current: null },
      submitCountRef: { current: 0 },
    }
    const input: FieldControlInput = {
      value: s.inputPrimitive.capabilities.fieldControl.value(instance.state, instance.options),
      id: 'base',
      controlId: undefined,
      name: options.name as string | undefined,
      disabled: options.disabled,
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
      form,
    }
    const params = link.prepare(input)
    link.write(params)
    link.sync(params)
    return { instance, link, field, form, element: root.element as HTMLInputElement }
  }

  it('records its element as the Field control', () => {
    const { instance, element, field } = setup()
    expect(instance.state.inputElement).toBe(element)
    expect(instance.state.controlElement).toBe(element)
    const registration = field.registerFieldControl.mock.lastCall![1]
    expect(registration.controlRef.current).toBe(element)
    element.value = 'read'
    expect(registration.getValue()).toBe('read')
  })

  it('sets filled from the element while uncontrolled', () => {
    expect(setup({ defaultValue: 'x' }).field.setFilled).toHaveBeenLastCalledWith(true)
    expect(setup().field.setFilled).toHaveBeenLastCalledWith(false)
    expect(setup({ value: '', defaultValue: 'x' }).field.setFilled).toHaveBeenLastCalledWith(false)
  })

  it('runs onValueChange and then the Field on an uncontrolled change', () => {
    const order: string[] = []
    const onValueChange = vi.fn(() => order.push('onValueChange'))
    const { link, field, form, element } = setup({ onValueChange })
    field.validation.change.mockImplementation(() => order.push('validate'))
    link.changed(type(element, 'a'))
    expect(onValueChange.mock.lastCall![0]).toBe('a')
    expect(field.setDirty).toHaveBeenLastCalledWith(true)
    expect(field.setFilled).toHaveBeenLastCalledWith(true)
    expect(form.clearErrors).toHaveBeenCalledTimes(1)
    expect(order).toEqual(['onValueChange', 'validate'])
    link.changed(type(element, ''))
    expect(field.setDirty).toHaveBeenLastCalledWith(false)
    expect(field.setFilled).toHaveBeenLastCalledWith(false)
  })

  it('does not validate a canceled or prevented change, but keeps dirty and filled', () => {
    const { link, field, form, element } = setup({
      onValueChange: (_: string, details: { cancel(): void }) => details.cancel(),
    })
    link.changed(type(element, 'a'))
    expect(field.setDirty).toHaveBeenLastCalledWith(true)
    expect(field.validation.change).not.toHaveBeenCalled()
    expect(form.clearErrors).not.toHaveBeenCalled()

    const other = setup()
    const event = type(other.element, 'b')
    event.preventDefault()
    other.link.changed(event)
    expect(other.field.setFilled).toHaveBeenLastCalledWith(true)
    expect(other.field.validation.change).not.toHaveBeenCalled()
  })

  it('leaves a controlled change to the value it is given', () => {
    const onValueChange = vi.fn()
    const { link, field, element } = setup({ value: '', onValueChange })
    field.setDirty.mockClear()
    link.changed(type(element, 'a'))
    expect(onValueChange.mock.lastCall![0]).toBe('a')
    expect(field.setDirty).not.toHaveBeenCalled()
    expect(field.validation.change).not.toHaveBeenCalled()
  })

  it('validates on Enter outside a form, and after a form that does not submit', async () => {
    vi.useFakeTimers()
    try {
      const { link, field, form, element } = setup()
      element.value = 'v'
      link.keydown({ key: 'a', defaultPrevented: false })
      expect(field.setTouched).not.toHaveBeenCalled()
      link.keydown({ key: 'Enter', defaultPrevented: false })
      expect(field.setTouched).toHaveBeenCalledWith(true)
      expect(field.validation.commit).toHaveBeenLastCalledWith('v')

      const owner = document.createElement('form')
      document.body.append(owner)
      owner.append(element)
      form.elementRef.current = owner as never
      field.validation.commit.mockClear()
      link.keydown({ key: 'Enter', defaultPrevented: false })
      expect(field.validation.commit).not.toHaveBeenCalled()
      vi.advanceTimersByTime(0)
      expect(field.validation.commit).toHaveBeenCalledWith('v')

      field.validation.commit.mockClear()
      link.keydown({ key: 'Enter', defaultPrevented: false })
      form.submitCountRef.current += 1
      vi.advanceTimersByTime(0)
      expect(field.validation.commit).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('commits the element value on blur in the onBlur mode, again once normalized', async () => {
    const field = { ...fakeField(''), validationMode: 'onBlur' }
    const { link, element } = setup({ value: 'a ' }, field)
    element.value = 'a '
    link.blurred()
    expect(field.setTouched).toHaveBeenCalledWith(true)
    expect(field.validation.commit).toHaveBeenLastCalledWith('a ')
    element.value = 'a'
    await Promise.resolve()
    expect(field.validation.commit).toHaveBeenLastCalledWith('a')
    expect(field.validation.commit).toHaveBeenCalledTimes(2)
  })

  it('focuses an element with the autofocus attribute when it is bound', () => {
    const instance = s.kernel.createInstance(s.inputPrimitive, {
      host: s.testHost.host(),
      options: {},
    })
    const element = document.createElement('input')
    element.setAttribute('autofocus', '')
    document.body.append(element)
    expect(document.activeElement).not.toBe(element)
    unmounts.push(bindPart(instance, 'root', element, {}))
    expect(document.activeElement).toBe(element)
  })

  it('writes a controlled value the author did not take back to the element, if asked to', async () => {
    const make = (revert: boolean) => {
      const field = fakeField()
      const instance = s.kernel.createInstance(s.inputPrimitive, {
        host: s.testHost.host(),
        options: { value: 'x' },
      })
      const root = mount(instance, 'root', { tag: 'input' })
      unmounts.push(root.unmount)
      const form = { clearErrors: vi.fn() }
      const control = new NativeControl(instance, { field, form }, revert)
      return { control, element: root.element as HTMLInputElement }
    }
    const kept = make(true)
    kept.control.changed(type(kept.element, 'xy'))
    expect(kept.element.value).toBe('xy')
    await Promise.resolve()
    expect(kept.element.value).toBe('x')
    const other = make(false)
    other.control.changed(type(other.element, 'xy'))
    await Promise.resolve()
    expect(other.element.value).toBe('xy')
  })
})
