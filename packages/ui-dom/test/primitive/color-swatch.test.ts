// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadColorSwatch() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const core = await import('@hamur/ui-core')
  const module = await import('../../src/color-swatch')
  return { ...k, kernel, core, ...module }
}

describe('colorSwatchPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadColorSwatch>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadColorSwatch()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
  })

  const create = (options: Record<string, unknown> = {}) =>
    s.kernel.createInstance(s.colorSwatchPrimitive, { host: s.testHost.host(), options })
  const part = (...args: Parameters<typeof mount>) => {
    const mounted = mount(...args)
    unmounts.push(mounted.unmount)
    return mounted
  }

  it('names the image by its color and writes the color variables', () => {
    const root = part(create({ color: 'rgb(0 0 255 / 50%)' }), 'root', { tag: 'div' }).element

    expect(root.getAttribute('role')).toBe('img')
    expect(root.getAttribute('aria-label')).toBe(
      s.core.getColorSwatchModel({ color: 'rgb(0 0 255 / 50%)' }).label,
    )
    expect(root.style.getPropertyValue('--color')).toBe('rgb(0 0 255 / 0.5)')
    expect(root.style.getPropertyValue('--color-opaque')).toBe('rgb(0 0 255)')
    expect(root.hasAttribute('data-transparent')).toBe(true)
    expect(root.hasAttribute('data-empty')).toBe(false)
  })

  it('is empty and named by labels.noColor for null', () => {
    const root = part(create({ color: null, labels: { noColor: 'None' } }), 'root', {
      tag: 'div',
    }).element

    expect(root.getAttribute('aria-label')).toBe('None')
    expect(root.hasAttribute('data-empty')).toBe(true)
    expect(root.style.getPropertyValue('--color')).toBe('transparent')
  })

  it("keeps the author's name", () => {
    const instance = create({ color: '#ff0000' })
    const labelled = part(instance, 'root', {
      tag: 'div',
      props: { 'aria-labelledby': 'brand' },
    }).element
    expect(labelled.hasAttribute('aria-label')).toBe(false)
    expect(labelled.getAttribute('aria-labelledby')).toBe('brand')
  })

  it("shows the picker's color without color, and its own color with it", () => {
    const picker = s.core.getColorPickerModel({
      value: '#336699',
      format: 'hex',
      colorSpace: 'hsv',
      gamut: 'srgb',
      disabled: false,
      readOnly: false,
      required: false,
    })
    const shown = part(create({ picker }), 'root', { tag: 'div' }).element
    expect(shown.style.getPropertyValue('--color')).toBe(picker.css)

    const own = part(create({ picker, color: '#ff0000' }), 'root', { tag: 'div' }).element
    expect(own.style.getPropertyValue('--color')).toBe('rgb(255 0 0)')
  })
})
