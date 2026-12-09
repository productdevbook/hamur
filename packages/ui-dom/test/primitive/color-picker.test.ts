// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadColorPicker() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/color-picker')
  return { ...k, kernel, ...module }
}

describe('colorPickerPrimitive', () => {
  let c: Awaited<ReturnType<typeof loadColorPicker>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    c = await loadColorPicker()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
  })

  const part = (...args: Parameters<typeof mount>) => {
    const mounted = mount(...args)
    unmounts.push(mounted.unmount)
    return mounted.element
  }
  const picker = (options: Record<string, unknown> = {}) =>
    c.kernel.createInstance(c.colorPickerPrimitive, {
      host: c.testHost.host(),
      options: { ariaLabel: 'Background', formatLocale: 'en-US', ...options },
    })
  const scope = (primitive: Parameters<typeof c.kernel.createInstance>[0], options: object) =>
    c.kernel.createInstance(primitive, { host: c.testHost.host(), options: options as never })

  it('renders the Root as a group with the color as CSS variables', () => {
    const root = part(picker({ defaultValue: '#6699cc' }), 'root', { tag: 'div' })
    expect(root.getAttribute('role')).toBe('group')
    expect((root as HTMLElement).style.getPropertyValue('--color')).toBe('rgb(102 153 204)')
    expect((root as HTMLElement).style.getPropertyValue('--color-opaque')).toBe('rgb(102 153 204)')
    expect(root.hasAttribute('data-empty')).toBe(false)
  })

  it('submits the color in `format` and nothing while empty', () => {
    const instance = picker({ defaultValue: 'rgb(102 153 204)', name: 'color' })
    const input = part(instance, 'hiddenInput', { tag: 'input' })
    expect(input.getAttribute('value')).toBe('#6699cc')
    const empty = part(picker({ name: 'color' }), 'hiddenInput', { tag: 'input' })
    expect(empty.getAttribute('value')).toBe('')
  })

  it("names a ChannelSlider's input by the Root's label and the channel", () => {
    const root = picker({ defaultValue: '#6699cc' })
    const slider = scope(c.colorPickerChannelSliderPrimitive, { root, channel: 'hue' })
    const input = part(slider, 'input', { tag: 'input', props: { inputId: 'hue' } })
    expect(input.getAttribute('aria-label')).toBe('Background, Hue')
    expect(input.getAttribute('aria-valuenow')).toBe('210')
    expect(input.getAttribute('type')).toBe('range')
  })

  it('sets the color from a range input, then commits it', () => {
    const changes: (string | null)[] = []
    const commits: (string | null)[] = []
    const root = picker({
      defaultValue: '#6699cc',
      onValueChange: (value: string | null) => changes.push(value),
      onValueCommitted: (value: string | null) => commits.push(value),
    })
    const slider = scope(c.colorPickerChannelSliderPrimitive, { root, channel: 'hue' })
    const input = part(slider, 'input', { tag: 'input', props: { inputId: 'hue' } })
    const element = input as HTMLInputElement
    element.value = '0'
    element.dispatchEvent(new Event('change', { bubbles: true }))
    expect(changes).toEqual(['#cc6666'])
    expect(commits).toEqual(['#cc6666'])
    expect(element.getAttribute('aria-valuenow')).toBe('0')
  })

  it('keeps the color when the change is canceled', () => {
    const root = picker({
      defaultValue: '#6699cc',
      onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
    })
    const rootElement = part(root, 'root', { tag: 'div' })
    const slider = scope(c.colorPickerChannelSliderPrimitive, { root, channel: 'hue' })
    const input = part(slider, 'input', { tag: 'input', props: { inputId: 'hue' } })
    ;(input as HTMLInputElement).value = '0'
    input.dispatchEvent(new Event('change', { bubbles: true }))
    expect(rootElement.getAttribute('style')).toContain('rgb(102 153 204)')
  })

  it('commits typed text on Enter and restores invalid text on blur', () => {
    const changes: (string | null)[] = []
    const root = picker({
      defaultValue: '#6699cc',
      onValueChange: (value: string | null) => changes.push(value),
    })
    const instance = scope(c.colorPickerInputPrimitive, { root })
    const input = part(instance, 'root', { tag: 'input' }) as HTMLInputElement
    expect(input.getAttribute('value')).toBe('#6699cc')
    input.value = '#ff0000'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect(changes).toEqual(['#ff0000'])
    input.value = 'nope'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    expect(input.getAttribute('aria-invalid')).toBe('true')
    input.dispatchEvent(new FocusEvent('blur'))
    expect(input.getAttribute('value')).toBe('#ff0000')
    expect(input.hasAttribute('aria-invalid')).toBe(false)
  })
})
