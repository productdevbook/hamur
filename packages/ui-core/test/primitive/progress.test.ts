import { beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from './kernel'

async function loadProgress() {
  const k = await loadKernel()
  const module = await import('../../src/progress')
  return { ...k, ...module }
}

const SLOTS = ['root', 'track', 'indicator', 'value', 'label'] as const
const percent = (value: number, locale?: string) =>
  new Intl.NumberFormat(locale, { style: 'percent' }).format(value)

describe('progressPrimitive', () => {
  let p: Awaited<ReturnType<typeof loadProgress>>
  beforeAll(async () => {
    p = await loadProgress()
  })

  const create = (options: Record<string, unknown> = {}, env?: 'server' | 'browser') =>
    p.kernel.createInstance(p.progressPrimitive, {
      host: p.testHost.host(env),
      options: options as never,
    })
  const mount = (options: Record<string, unknown> = {}) => {
    const instance = create(options)
    instance.hydrated()
    return instance
  }

  it('has five slots with their tags, whose attribute names are listed without `names`', () => {
    expect(Object.keys(p.progressPrimitive.slots)).toEqual([...SLOTS])
    expect(p.progressTags).toEqual({
      root: 'div',
      track: 'div',
      indicator: 'div',
      value: 'span',
      label: 'span',
    })
    const status = ['data-progressing', 'data-complete', 'data-indeterminate']
    const { root, indicator, value, label, track } = p.progressPrimitive.slots
    expect(root.names).toEqual([
      'data-slot',
      ...status,
      'aria-labelledby',
      'aria-valuemax',
      'aria-valuemin',
      'aria-valuenow',
      'aria-valuetext',
      'role',
    ])
    expect(track.names).toEqual(['data-slot', ...status])
    expect(indicator.names).toEqual(['data-slot', ...status, 'style'])
    expect(value.names).toEqual(['data-slot', ...status, 'aria-hidden'])
    expect(label.names).toEqual(['data-slot', ...status, 'role'])
    const escapes = SLOTS.flatMap((slot) =>
      Object.values(p.progressPrimitive.slots[slot].attrs).filter(
        (entry) => typeof entry === 'object' && entry !== null && '~names' in entry,
      ),
    )
    expect(escapes).toEqual([])
  })

  it('declares the options with their defaults', () => {
    const { options } = p.progressPrimitive
    expect(Object.keys(options)).toEqual([
      'value',
      'min',
      'max',
      'format',
      'locale',
      'getAriaValueText',
    ])
    expect(options.min).toMatchObject({ kind: 'number', default: 0 })
    expect(options.max).toMatchObject({ kind: 'number', default: 100 })
    expect(options.getAriaValueText).toMatchObject({ kind: 'callback' })
  })

  it.each([
    { name: 'null', value: null, status: 'indeterminate' },
    { name: 'NaN', value: Number.NaN, status: 'indeterminate' },
    { name: 'Infinity', value: Number.POSITIVE_INFINITY, status: 'indeterminate' },
    { name: '0', value: 0, status: 'progressing' },
    { name: '100', value: 100, status: 'complete' },
    { name: '130', value: 130, status: 'complete' },
  ])('gives every part the status of a value $name', ({ value, status }) => {
    const instance = mount({ value })
    for (const slot of SLOTS) {
      const part = p.testHost.render(instance, slot)
      expect(part.result.state).toEqual({ status })
      expect(part.result.attrs[`data-${status}`]).toBe('')
    }
  })

  it('writes the range attributes, the text and the width of a determinate value', () => {
    const instance = mount({ value: 30, min: 20, max: 40 })
    const root = p.testHost.render(instance, 'root')
    expect(root.result.attrs).toMatchObject({
      role: 'progressbar',
      'aria-valuemin': '20',
      'aria-valuemax': '40',
      'aria-valuenow': '30',
      'aria-valuetext': percent(0.5),
    })
    expect(p.testHost.render(instance, 'indicator').result.attrs.style).toBe(
      'inset-inline-start: 0; height: inherit; width: 50%;',
    )
    expect(p.testHost.render(instance, 'value').result.attrs['aria-hidden']).toBe('true')
    expect(p.getProgressValueChildren(instance.options, undefined)).toBe(percent(0.5))
  })

  it('writes no value and no width while indeterminate, and the indeterminate text', () => {
    const instance = mount({ value: null })
    const root = p.testHost.render(instance, 'root')
    expect(root.result.attrs['aria-valuenow']).toBe(undefined)
    expect(root.result.attrs['aria-valuetext']).toBe('indeterminate progress')
    expect(p.testHost.render(instance, 'indicator').result.attrs.style).toBe(undefined)
    expect(p.getProgressValueChildren(instance.options, undefined)).toBe(null)
    const children = vi.fn(() => 'shown')
    expect(p.getProgressValueChildren(instance.options, undefined, children)).toBe('shown')
    expect(children).toHaveBeenCalledWith('indeterminate', null)
  })

  it('calls `getAriaValueText` with the formatted and the raw value', () => {
    const getAriaValueText = vi.fn(
      (formatted: string, value: number | null) => `${formatted}/${value}`,
    )
    const instance = mount({ value: 50, max: 40, getAriaValueText })
    const root = p.testHost.render(instance, 'root')
    expect(getAriaValueText).toHaveBeenLastCalledWith(percent(1), 50)
    expect(root.result.attrs['aria-valuetext']).toBe(`${percent(1)}/50`)
  })

  it('calls every handler of a callback option given as a list, and returns the last result', () => {
    const first = vi.fn((formatted: string) => `first ${formatted}`)
    const second = vi.fn((formatted: string) => `second ${formatted}`)
    const instance = mount({ value: 50, max: 40, getAriaValueText: [first, second] })
    const root = p.testHost.render(instance, 'root')
    expect(first).toHaveBeenCalledWith(percent(1), 50)
    expect(second).toHaveBeenCalledWith(percent(1), 50)
    expect(root.result.attrs['aria-valuetext']).toBe(`second ${percent(1)}`)
  })

  it('formats with en-US until hydration, then with the runtime locale; a given locale always wins', () => {
    const format = { maximumFractionDigits: 1 }
    const server = create({ value: 1234.5, max: 2000, format }, 'server')
    const root = p.testHost.render(server, 'root')
    const en = (1234.5).toLocaleString('en-US', format)
    expect(root.result.attrs['aria-valuetext']).toBe(en)
    const browser = create({ value: 1234.5, max: 2000, format })
    const part = p.testHost.render(browser, 'root')
    expect(part.result.attrs['aria-valuetext']).toBe(en)
    browser.hydrated()
    expect(part.renders).toBe(2)
    expect(part.result.attrs['aria-valuetext']).toBe((1234.5).toLocaleString(undefined, format))
    const given = create({ value: 1234.5, max: 2000, format, locale: 'de-DE' }, 'server')
    expect(p.testHost.render(given, 'root').result.attrs['aria-valuetext']).toBe(
      (1234.5).toLocaleString('de-DE', format),
    )
  })

  it('names the root by the label only while a label is bound', () => {
    const instance = mount({ value: 30 })
    const root = p.testHost.render(instance, 'root')
    const label = p.testHost.render(instance, 'label', { id: 'name' })
    expect(root.result.attrs['aria-labelledby']).toBe(undefined)
    const api = instance.api as { label(): () => void }
    const release = api.label()
    expect(root.result.attrs['aria-labelledby']).toBe('name')
    const second = api.label()
    release()
    expect(root.result.attrs['aria-labelledby']).toBe('name')
    second()
    expect(root.result.attrs['aria-labelledby']).toBe(undefined)
    label.unmount()
  })

  it('evaluates each part once per value change, and not for an equal update', () => {
    const instance = mount({ value: 10 })
    const parts = SLOTS.map((slot) => p.testHost.render(instance, slot))
    expect(parts.map((part) => part.renders)).toEqual([1, 1, 1, 1, 1])
    instance.update({ value: 20 })
    expect(parts.map((part) => part.renders)).toEqual([2, 2, 2, 2, 2])
    instance.update({ value: 20 })
    expect(parts.map((part) => part.renders)).toEqual([2, 2, 2, 2, 2])
    instance.update({ value: 20, format: { style: 'currency', currency: 'USD' } })
    expect(parts.map((part) => part.renders)).toEqual([3, 2, 2, 3, 2])
  })
})
