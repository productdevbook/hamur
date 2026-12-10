import { beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from './kernel'

async function loadMeter() {
  const k = await loadKernel()
  const module = await import('../../src/meter')
  return { ...k, ...module }
}

const SLOTS = ['root', 'track', 'indicator', 'value', 'label'] as const
const percent = (value: number, locale?: string) =>
  new Intl.NumberFormat(locale, { style: 'percent' }).format(value)

describe('meterPrimitive', () => {
  let m: Awaited<ReturnType<typeof loadMeter>>
  beforeAll(async () => {
    m = await loadMeter()
  })

  const create = (options: Record<string, unknown> = {}, env?: 'server' | 'browser') =>
    m.kernel.createInstance(m.meterPrimitive, {
      host: m.testHost.host(env),
      options: options as never,
    })
  const mount = (options: Record<string, unknown> = {}) => {
    const instance = create(options)
    instance.hydrated()
    return instance
  }

  it('has five slots with their tags, no data attribute but `data-slot` and no `names`', () => {
    expect(Object.keys(m.meterPrimitive.slots)).toEqual([...SLOTS])
    expect(m.meterTags).toEqual({
      root: 'div',
      track: 'div',
      indicator: 'div',
      value: 'span',
      label: 'span',
    })
    const { root, track, indicator, value, label } = m.meterPrimitive.slots
    expect(root.names).toEqual([
      'data-slot',
      'aria-labelledby',
      'aria-valuemax',
      'aria-valuemin',
      'aria-valuenow',
      'aria-valuetext',
      'role',
    ])
    expect(track.names).toEqual(['data-slot'])
    expect(indicator.names).toEqual(['data-slot', 'style'])
    expect(value.names).toEqual(['data-slot', 'aria-hidden'])
    expect(label.names).toEqual(['data-slot', 'role'])
    const escapes = SLOTS.flatMap((slot) =>
      Object.values(m.meterPrimitive.slots[slot].attrs).filter(
        (entry) => typeof entry === 'object' && entry !== null && '~names' in entry,
      ),
    )
    expect(escapes).toEqual([])
  })

  it('writes the range attributes, the text and the width, with an empty state on every part', () => {
    const instance = mount({ value: 30, min: 20, max: 40 })
    expect(m.testHost.render(instance, 'root').result.attrs).toMatchObject({
      role: 'meter',
      'aria-valuemin': '20',
      'aria-valuemax': '40',
      'aria-valuenow': '30',
      'aria-valuetext': percent(0.5),
    })
    expect(m.testHost.render(instance, 'indicator').result.attrs.style).toBe(
      'inset-inline-start: 0; height: inherit; width: 50%;',
    )
    expect(m.getMeterValueChildren(instance.options, undefined)).toBe(percent(0.5))
    for (const slot of SLOTS) {
      expect(m.testHost.render(instance, slot).result.state).toEqual({})
    }
  })

  it('clamps to the range and counts NaN as `min`; the raw value reaches the callbacks', () => {
    const getAriaValueText = vi.fn((formatted: string, value: number) => `${formatted}/${value}`)
    const instance = mount({ value: Number.NaN, min: 20, max: 40, getAriaValueText })
    const root = m.testHost.render(instance, 'root')
    expect(root.result.attrs['aria-valuenow']).toBe('20')
    expect(getAriaValueText).toHaveBeenLastCalledWith(percent(0), Number.NaN)
    expect(m.testHost.render(instance, 'indicator').result.attrs.style).toContain('width: 0%;')
    instance.update({ value: 50, min: 20, max: 40, getAriaValueText })
    expect(root.result.attrs['aria-valuenow']).toBe('40')
    const children = vi.fn(() => 'shown')
    expect(m.getMeterValueChildren(instance.options, undefined, children)).toBe('shown')
    expect(children).toHaveBeenCalledWith(percent(1), 50)
  })

  it('formats with en-US until hydration, then with the runtime locale; a given locale always wins', () => {
    const format = { maximumFractionDigits: 1 }
    const en = (1234.5).toLocaleString('en-US', format)
    const server = create({ value: 1234.5, max: 2000, format }, 'server')
    expect(m.testHost.render(server, 'root').result.attrs['aria-valuetext']).toBe(en)
    const browser = create({ value: 1234.5, max: 2000, format })
    const part = m.testHost.render(browser, 'root')
    browser.hydrated()
    expect(part.renders).toBe(2)
    expect(part.result.attrs['aria-valuetext']).toBe((1234.5).toLocaleString(undefined, format))
    const given = create({ value: 1234.5, max: 2000, format, locale: 'de-DE' }, 'server')
    expect(m.testHost.render(given, 'root').result.attrs['aria-valuetext']).toBe(
      (1234.5).toLocaleString('de-DE', format),
    )
  })

  it('names the root by the label only while a label is bound', () => {
    const instance = mount({ value: 30 })
    const root = m.testHost.render(instance, 'root')
    m.testHost.render(instance, 'label', { id: 'name' })
    expect(root.result.attrs['aria-labelledby']).toBe(undefined)
    const release = (instance.api as { label(): () => void }).label()
    expect(root.result.attrs['aria-labelledby']).toBe('name')
    release()
    expect(root.result.attrs['aria-labelledby']).toBe(undefined)
  })

  it('evaluates each part once per value change, and not for an equal update', () => {
    const instance = mount({ value: 10 })
    const parts = SLOTS.map((slot) => m.testHost.render(instance, slot))
    instance.update({ value: 20 })
    expect(parts.map((part) => part.renders)).toEqual([2, 1, 2, 2, 1])
    instance.update({ value: 20 })
    expect(parts.map((part) => part.renders)).toEqual([2, 1, 2, 2, 1])
    instance.update({ value: 20, locale: 'de-DE' })
    expect(parts.map((part) => part.renders)).toEqual([3, 1, 2, 3, 1])
  })
})
