// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { bindPart } from '../../src/primitive'
import { mount } from './mount'

async function loadOTPField() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/otp-field')
  return { ...k, kernel, ...module }
}

const typed = (element: HTMLInputElement, value: string) => {
  element.value = value
  element.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }))
}

describe('otpFieldPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadOTPField>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadOTPField()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
  })

  const create = (options: Record<string, unknown> = {}, env?: 'server' | 'browser') =>
    s.kernel.createInstance(s.otpFieldPrimitive, {
      host: s.testHost.host(env),
      options: { length: 3, ...options },
    })
  const dom = (instance: ReturnType<typeof create>, length = 3) => {
    const root = mount(instance, 'root', { tag: 'div' })
    const slots = Array.from({ length }, (_, key) =>
      mount(instance, 'slot', { tag: 'input', props: { key } }),
    )
    // The renderer's commit: what runs after it (`watchProps`) runs here.
    const commit = bindPart(instance, 'root', document.createElement('div'))
    unmounts.push(commit, root.unmount, ...slots.map((slot) => slot.unmount))
    return {
      root,
      mounted: slots,
      slots: slots.map((slot) => slot.element as HTMLInputElement),
      commit: () => commit.update?.({}),
    }
  }

  it('has a group root, keyed inputs and a hidden input, a group `fieldControl`', () => {
    expect(s.otpFieldTags).toEqual({ root: 'div', slot: 'input' })
    expect(Object.keys(s.otpFieldPrimitive.slots.slot.props)).toEqual(['key', 'aria-label'])
    expect(s.otpFieldPrimitive.capabilities.fieldControl).toMatchObject({
      name: 'fieldControl',
      focusParts: true,
    })
    expect(s.otpFieldPrimitive.capabilities.hiddenInput).toEqual({
      name: 'hiddenInput',
      control: 'slot',
      slots: ['input'],
    })
  })

  it('renders the value across the inputs on the server, the tab stop on the next empty one', () => {
    const instance = create({ defaultValue: '12' }, 'server')
    const root = s.testHost.render(instance, 'root')
    const slots = [0, 1, 2].map((key) => s.testHost.render(instance, 'slot', { key }))
    expect(root.result.attrs.role).toBe('group')
    expect(root.result.attrs['data-filled']).toBe('')
    expect(root.result.attrs['data-complete']).toBe(undefined)
    expect(slots.map((slot) => slot.result.attrs.value)).toEqual(['1', '2', ''])
    expect(slots.map((slot) => slot.result.attrs.tabindex)).toEqual(['-1', '-1', '0'])
    expect(slots.map((slot) => slot.result.attrs.maxlength)).toEqual(['3', undefined, undefined])
    const hidden = s.testHost.render(instance, 'input')
    expect(hidden.result.attrs.value).toBe('12')
    expect(hidden.result.attrs['aria-hidden']).toBe('true')
  })

  it('takes a typed character, reports the change and completes the value', () => {
    const onValueChange = vi.fn()
    const onValueComplete = vi.fn()
    const instance = create({ onValueChange, onValueComplete })
    const { slots, commit } = dom(instance)
    typed(slots[0], '1')
    commit()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('1')
    expect(onValueChange.mock.calls[0][1].reason).toBe('input-change')
    expect(slots[0].getAttribute('value')).toBe('1')
    expect(onValueComplete).not.toHaveBeenCalled()
    typed(slots[1], '23')
    expect(instance.state.value).toBe('123')
    commit()
    expect(onValueComplete).toHaveBeenCalledTimes(1)
    expect(onValueComplete.mock.calls[0][0]).toBe('123')
  })

  it('drops characters the validation type refuses and reports them', () => {
    const onValueInvalid = vi.fn()
    const instance = create({ onValueInvalid })
    const { slots } = dom(instance)
    typed(slots[0], 'a')
    expect(instance.state.value).toBe('')
    expect(onValueInvalid).toHaveBeenCalledTimes(1)
    expect(onValueInvalid.mock.calls[0][0]).toBe('a')
  })

  it('takes an input and the change after it, in the same task, as one edit', () => {
    const onValueInvalid = vi.fn()
    const instance = create({ onValueInvalid })
    const { slots } = dom(instance)
    slots[0].value = 'a'
    slots[0].dispatchEvent(new Event('change', { bubbles: true, cancelable: true }))
    slots[0].dispatchEvent(new Event('input', { bubbles: true, cancelable: true }))
    expect(onValueInvalid).toHaveBeenCalledTimes(1)
  })

  it('takes the same text typed again in a later task as another edit', async () => {
    const onValueInvalid = vi.fn()
    const instance = create({ onValueInvalid })
    const { slots } = dom(instance)
    typed(slots[0], 'a')
    await Promise.resolve()
    typed(slots[0], 'a')
    expect(onValueInvalid).toHaveBeenCalledTimes(2)
  })

  it('warns about a length that does not match the inputs once they are bound', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const instance = create({ length: 4 })
      const slots = [0, 1].map((key) => mount(instance, 'slot', { tag: 'input', props: { key } }))
      unmounts.push(...slots.map((slot) => slot.unmount))
      expect(warn).not.toHaveBeenCalled()
      await Promise.resolve()
      expect(warn).toHaveBeenCalledTimes(1)
      expect(String(warn.mock.calls[0][0])).toContain('must match the number of rendered')
    } finally {
      warn.mockRestore()
    }
  })

  it('evaluates the root and each input once per typed character', () => {
    const instance = create()
    const { root, mounted, slots } = dom(instance)
    const counts = () => [root.renders, ...mounted.map((slot) => slot.renders)]
    const before = counts()
    typed(slots[0], '1')
    expect(counts()).toEqual(before.map((n) => n + 1))
  })

  it('focuses and blurs its Field once per visit to the group, validating on blur', () => {
    const instance = create({ defaultValue: '1' })
    const field = {
      validationMode: 'onBlur',
      focusOwnerRef: { current: null },
      validation: { commit: vi.fn() },
      setFocused: vi.fn(),
      setTouched: vi.fn(),
    }
    ;(instance.api as { setField(field: unknown, scope: unknown): void }).setField(
      s.kernel.FIELD_STATE,
      field,
    )
    const root = document.createElement('div')
    const outside = document.createElement('button')
    document.body.append(root, outside)
    unmounts.push(bindPart(instance, 'root', root))
    const slots = [0, 1].map((key) => mount(instance, 'slot', { tag: 'input', props: { key } }))
    unmounts.push(...slots.map((slot) => slot.unmount))
    const [first, second] = slots.map((slot) => slot.element as HTMLInputElement)
    root.append(first, second)
    first.dispatchEvent(new FocusEvent('focus'))
    expect(field.setFocused).toHaveBeenCalledWith(true)
    expect(instance.state.focused).toBe(true)
    first.dispatchEvent(new FocusEvent('blur', { relatedTarget: second }))
    second.dispatchEvent(new FocusEvent('focus'))
    expect(field.setTouched).not.toHaveBeenCalled()
    expect(field.validation.commit).not.toHaveBeenCalled()
    second.dispatchEvent(new FocusEvent('blur', { relatedTarget: outside }))
    expect(field.setTouched).toHaveBeenCalledWith(true)
    expect(field.setFocused).toHaveBeenLastCalledWith(false)
    expect(field.validation.commit).toHaveBeenCalledTimes(1)
    expect(field.validation.commit).toHaveBeenCalledWith('1')
    expect(instance.state.focused).toBe(false)
  })
})
