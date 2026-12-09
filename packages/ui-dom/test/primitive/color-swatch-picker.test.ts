// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadColorSwatchPicker() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/color-swatch-picker')
  return { ...k, kernel, ...module }
}

const COLORS = ['#ff0000', '#00ff00', '#0000ff']

describe('colorSwatchPickerPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadColorSwatchPicker>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadColorSwatchPicker()
  })
  afterEach(() => {
    // Children first: a removed root detaches its items, which the harness would mount again.
    for (let index = unmounts.length - 1; index >= 0; index -= 1) unmounts[index]()
    unmounts.length = 0
    document.body.innerHTML = ''
  })

  const create = (options: Record<string, unknown> = {}) =>
    s.kernel.createInstance(s.colorSwatchPickerPrimitive, { host: s.testHost.host(), options })
  const part = (...args: Parameters<typeof mount>) => {
    const mounted = mount(...args)
    unmounts.push(mounted.unmount)
    return mounted
  }
  const render = (options: Record<string, unknown> = {}) => {
    const instance = create(options)
    const root = part(instance, 'root', { tag: 'div' }).element
    const items = COLORS.map(
      (value) =>
        part(instance, 'item', {
          tag: 'span',
          props: { key: value, value },
          container: () => root,
        }).element,
    )
    return { instance, root, items }
  }

  it('renders a radiogroup whose items are radios named by their colors', () => {
    const { root, items } = render()
    expect(root.getAttribute('role')).toBe('radiogroup')
    expect(items.map((item) => item.getAttribute('role'))).toEqual(['radio', 'radio', 'radio'])
    expect(new Set(items.map((item) => item.getAttribute('aria-label'))).size).toBe(3)
    expect(items[0].style.getPropertyValue('--color')).toBe('rgb(255 0 0)')
  })

  it('checks the item equal to the value after parsing and gives it the tab stop', () => {
    const { items } = render({ defaultValue: '#0F0' })
    expect(items.map((item) => item.getAttribute('aria-checked'))).toEqual([
      'false',
      'true',
      'false',
    ])
    expect(items.map((item) => item.getAttribute('tabindex'))).toEqual(['-1', '0', '-1'])
  })

  it('checks a pressed item and reports item-press', () => {
    const reasons: string[] = []
    const { items } = render({
      onValueChange: (_: unknown, details: { reason: string }) => reasons.push(details.reason),
    })
    expect(items[2].getAttribute('aria-checked')).toBe('false')
    items[2].click()
    expect(items[2].getAttribute('aria-checked')).toBe('true')
    expect(reasons).toEqual(['item-press'])
  })

  it('moves and checks with the arrow keys', () => {
    const { items } = render({ defaultValue: '#ff0000' })
    items[0].focus()
    items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(items[1].getAttribute('aria-checked')).toBe('true')
    expect(document.activeElement).toBe(items[1])
  })

  it('submits the value through the hidden input, empty for none', () => {
    const { instance } = render({ name: 'preset' })
    const input = part(instance, 'input', { tag: 'input' }).element as HTMLInputElement
    expect(input.getAttribute('value')).toBe('')
    expect(input.getAttribute('name')).toBe('preset')
  })

  it("sets the picker's color inside a ColorPicker.Root", () => {
    const colors: unknown[] = []
    const picker = { value: '#ff0000', disabled: false, readOnly: false, colorSpace: 'hsv' }
    const actions = {
      setColor: (color: unknown) => {
        colors.push(color)
        return true
      },
      commit: () => {},
    }
    const { items } = render({ picker, pickerActions: actions })
    expect(items[0].getAttribute('aria-checked')).toBe('true')
    items[1].click()
    expect(colors).toHaveLength(1)
  })
})
