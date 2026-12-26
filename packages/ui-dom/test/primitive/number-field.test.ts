// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadNumberField() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/number-field')
  return { ...k, kernel, ...module }
}

const key = (k: string, init: KeyboardEventInit = {}) =>
  new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init })

describe('numberFieldPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadNumberField>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadNumberField()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
  })

  const create = (options: Record<string, unknown> = {}) =>
    s.kernel.createInstance(s.numberFieldPrimitive, { host: s.testHost.host(), options })
  const view = (instance: ReturnType<typeof create>) =>
    instance.state as unknown as import('../../src/number-field').NumberFieldView
  const dom = (instance: ReturnType<typeof create>) => {
    const parts = {
      root: mount(instance, 'root', { tag: 'div' }),
      control: mount(instance, 'control', { tag: 'input' }),
      increment: mount(instance, 'increment', { tag: 'button' }),
      decrement: mount(instance, 'decrement', { tag: 'button' }),
      input: mount(instance, 'input', { tag: 'input' }),
    }
    unmounts.push(...Object.values(parts).map((part) => part.unmount))
    return {
      renders: () => Object.values(parts).map((part) => part.renders),
      control: parts.control.element as HTMLInputElement,
      increment: parts.increment.element,
      decrement: parts.decrement.element,
      input: parts.input.element as HTMLInputElement,
    }
  }

  it('has a root, a group, the input as the Field control, steppers, a scrub area, its cursor and the hidden input', () => {
    expect(s.numberFieldTags).toEqual({
      root: 'div',
      group: 'div',
      control: 'input',
      increment: 'button',
      decrement: 'button',
      scrubArea: 'span',
      scrubAreaCursor: 'span',
    })
    expect(Object.keys(s.numberFieldPrimitive.capabilities).toSorted()).toEqual([
      'fieldControl',
      'hiddenInput',
    ])
    const fieldControl = s.numberFieldPrimitive.capabilities.fieldControl as {
      slot: string
      focusParts: boolean
      defaultControlId: (id: string) => string
    }
    expect(fieldControl.slot).toBe('control')
    expect(fieldControl.focusParts).toBe(true)
    expect(fieldControl.defaultControlId('base-ui-1')).toBe('base-ui-1')
  })

  it('shows the formatted value in the input and submits the number in the hidden input', () => {
    const instance = create({ defaultValue: 1234.5, locale: 'en-US', name: 'amount', min: 0 })
    const { control, input } = dom(instance)
    expect(control.getAttribute('value')).toBe('1,234.5')
    expect(control.getAttribute('aria-roledescription')).toBe('Number field')
    expect(input.getAttribute('type')).toBe('number')
    expect(input.getAttribute('name')).toBe('amount')
    expect(input.getAttribute('value')).toBe('1234.5')
    expect(input.getAttribute('min')).toBe('0')
  })

  it('steps on the arrow keys with the step, reporting the reason and direction, and commits', () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const instance = create({ defaultValue: 5, step: 2, onValueChange, onValueCommitted })
    const { control } = dom(instance)
    control.dispatchEvent(key('ArrowUp'))
    expect(view(instance).value).toBe(7)
    expect(onValueChange.mock.calls[0][0]).toBe(7)
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(onValueChange.mock.calls[0][1].direction).toBe(1)
    expect(onValueCommitted.mock.calls[0][0]).toBe(7)
    const large = create({ defaultValue: 0 })
    dom(large).control.dispatchEvent(key('ArrowUp', { shiftKey: true }))
    expect(view(large).value).toBe(10)
  })

  it('evaluates each part once for a step, and none for a canceled one', () => {
    let cancel = false
    const instance = create({
      defaultValue: 5,
      onValueChange: (_: unknown, details: { cancel(): void }) => cancel && details.cancel(),
    })
    const { control, renders } = dom(instance)
    const before = renders()
    control.dispatchEvent(key('ArrowUp'))
    expect(renders().map((count, index) => count - before[index])).toEqual([1, 1, 1, 1, 1])
    cancel = true
    const after = renders()
    control.dispatchEvent(key('ArrowUp'))
    expect(renders()).toEqual(after)
  })

  it('keeps the value when the change is canceled', () => {
    const instance = create({
      defaultValue: 5,
      onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
    })
    const { control } = dom(instance)
    control.dispatchEvent(key('ArrowUp'))
    expect(view(instance).value).toBe(5)
  })

  it('ignores a legacy composing arrow', () => {
    const instance = create({ defaultValue: 5 })
    const { control } = dom(instance)
    const event = key('ArrowUp')
    Object.defineProperty(event, 'which', { value: 229 })
    control.dispatchEvent(event)
    expect(view(instance).value).toBe(5)
    expect(event.defaultPrevented).toBe(false)
  })

  it('steps on a stepper press and disables the stepper at the boundary', () => {
    const instance = create({ defaultValue: 9, max: 10 })
    const { increment, decrement } = dom(instance)
    increment.click()
    expect(view(instance).value).toBe(10)
    expect(increment.hasAttribute('disabled')).toBe(true)
    expect(increment.hasAttribute('data-disabled')).toBe(true)
    expect(decrement.hasAttribute('disabled')).toBe(false)
    expect(increment.getAttribute('aria-label')).toBe('Increase')
  })

  it('keeps the typed text until the blur commits it, formatted', () => {
    const onValueCommitted = vi.fn()
    const instance = create({ locale: 'en-US', onValueCommitted })
    const { control } = dom(instance)
    control.value = '1234'
    control.dispatchEvent(new Event('input', { bubbles: true }))
    expect(view(instance).value).toBe(1234)
    expect(view(instance).typed).toBe('1234')
    expect(control.getAttribute('value')).toBe('1234')
    control.dispatchEvent(new FocusEvent('blur'))
    expect(view(instance).typed).toBe(null)
    expect(control.getAttribute('value')).toBe('1,234')
    expect(onValueCommitted.mock.calls[0][0]).toBe(1234)
    expect(onValueCommitted.mock.calls[0][1].reason).toBe('input-blur')
  })

  it('keeps the first scrub area until its pointer ends', () => {
    const instance = create({ defaultValue: 1 })
    dom(instance)
    const first = mount(instance, 'scrubArea', { tag: 'span' })
    const second = mount(instance, 'scrubArea', { tag: 'span' })
    unmounts.push(first.unmount, second.unmount)
    const init = { bubbles: true, pointerType: 'touch' }
    first.element.dispatchEvent(new PointerEvent('pointerdown', { ...init, pointerId: 1 }))
    second.element.dispatchEvent(new PointerEvent('pointerdown', { ...init, pointerId: 2 }))
    expect(view(instance).scrubArea).toBe(first.element)
    window.dispatchEvent(new PointerEvent('pointerup', { ...init, pointerId: 2 }))
    expect(view(instance).scrubbing).toBe(true)
  })

  it('scrubs in the scrub area pressed, which is the one whose cursor shows', () => {
    const instance = create({ defaultValue: 1 })
    dom(instance)
    const first = mount(instance, 'scrubArea', { tag: 'span' })
    const second = mount(instance, 'scrubArea', { tag: 'span' })
    unmounts.push(first.unmount, second.unmount)
    const press = new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 })
    Object.defineProperty(press, 'pointerType', { value: 'touch' })
    first.element.dispatchEvent(press)
    const state = view(instance)
    expect(state.scrubbing).toBe(true)
    expect(state.scrubArea).toBe(first.element)
    expect(state.touchInput).toBe(true)
    // A touch scrub shows no virtual cursor, in either area.
    expect(s.isNumberFieldScrubCursorShown(state, first.element)).toBe(false)
    expect(s.isNumberFieldScrubCursorShown(state, second.element)).toBe(false)
    first.unmount()
    expect(state.scrubbing).toBe(false)
    expect(state.scrubArea).toBe(null)
  })
})
