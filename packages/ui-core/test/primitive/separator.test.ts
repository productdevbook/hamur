import { beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from './kernel'

async function loadSeparator() {
  const k = await loadKernel()
  const module = await import('../../src/separator')
  return { ...k, separatorPrimitive: module.separatorPrimitive, tags: module.separatorTags }
}

describe('separatorPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadSeparator>>
  beforeAll(async () => {
    s = await loadSeparator()
  })

  const create = (options: Record<string, unknown> = {}, env?: 'server' | 'browser') =>
    s.kernel.createInstance(s.separatorPrimitive, { host: s.testHost.host(env), options })

  it('has one slot, a div, whose attribute names are listed without `names`', () => {
    expect(Object.keys(s.separatorPrimitive.slots)).toEqual(['root'])
    expect(s.tags).toEqual({ root: 'div' })
    const { root } = s.separatorPrimitive.slots
    expect(root.names).toEqual(['data-slot', 'role', 'aria-orientation', 'data-orientation'])
    const escapes = Object.values(root.attrs).filter(
      (entry) => typeof entry === 'object' && entry !== null && '~names' in entry,
    )
    expect(escapes).toEqual([])
  })

  it('declares orientation as an enum defaulting to horizontal', () => {
    expect(s.separatorPrimitive.options.orientation).toMatchObject({
      kind: 'enum',
      values: ['horizontal', 'vertical'],
      default: 'horizontal',
    })
  })

  it.each([
    { name: 'the default', options: {}, orientation: 'horizontal' },
    { name: 'horizontal', options: { orientation: 'horizontal' }, orientation: 'horizontal' },
    { name: 'vertical', options: { orientation: 'vertical' }, orientation: 'vertical' },
  ])('renders $name orientation in the attributes and the state', ({ options, orientation }) => {
    const root = s.testHost.render(create(options), 'root')
    expect(root.result.attrs).toEqual({
      'data-slot': 'separator',
      role: 'separator',
      'aria-orientation': orientation,
      'data-orientation': orientation,
    })
    expect(root.result.state).toEqual({ orientation })
  })

  it('renders the same attributes on the server', () => {
    const root = s.testHost.render(create({ orientation: 'vertical' }, 'server'), 'root')
    expect(root.result.attrs['aria-orientation']).toBe('vertical')
    expect(root.result.attrs['data-orientation']).toBe('vertical')
  })

  it('evaluates the part once per orientation change and not for an equal update', () => {
    const instance = create()
    const root = s.testHost.render(instance, 'root')
    expect(root.renders).toBe(1)
    instance.update({ orientation: 'vertical' })
    expect(root.renders).toBe(2)
    expect(root.result.attrs['aria-orientation']).toBe('vertical')
    instance.update({ orientation: 'vertical' })
    expect(root.renders).toBe(2)
    instance.update({})
    expect(root.renders).toBe(3)
    expect(root.result.attrs['aria-orientation']).toBe('horizontal')
  })
})
