import { beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from './kernel'
import { defineTestPrimitive } from './fixture'
import type { Calls } from './fixture'

const dataSlots = (primitive: { slots: Record<string, { attrs: Record<string, unknown> }> }) =>
  Object.fromEntries(
    Object.entries(primitive.slots).map(([slot, record]) => [slot, record.attrs['data-slot']]),
  )

describe('data-slot (decision 90)', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  beforeAll(async () => {
    k = await loadKernel()
  })

  it("lists the name on every slot without evaluating any attribute, the primitive's name for the root", () => {
    const calls: Calls = new Map()
    const primitive = defineTestPrimitive(k.kernel, calls)
    expect(dataSlots(primitive)).toEqual({
      root: 'test',
      item: 'test-item',
      trigger: 'test-trigger',
      popup: 'test-popup',
    })
    expect(primitive.slots.root.names[0]).toBe('data-slot')
    expect(primitive.slots.popup.names).toContain('data-slot')
    expect(calls.size).toBe(0)
  })

  it("gives a slot's name as props for an element written by hand", () => {
    const primitive = defineTestPrimitive(k.kernel, new Map())
    expect(k.kernel.slotMark(primitive, 'root')).toEqual({ 'data-slot': 'test' })
    expect(k.kernel.slotMark(primitive, 'popup')).toEqual({ 'data-slot': 'test-popup' })
  })

  it('writes a camelCase slot key and name in kebab case', () => {
    const primitive = k.kernel.definePrimitive({
      name: 'overflowList',
      slots: (slot) => ({ root: slot({}), groupLabel: slot({}) }),
    })
    expect(dataSlots(primitive)).toEqual({
      root: 'overflow-list',
      groupLabel: 'overflow-list-group-label',
    })
  })

  it('names a slot named like the primitive by the name alone', () => {
    const primitive = k.kernel.definePrimitive({
      name: 'toast',
      slots: (slot) => ({ viewport: slot({}), toast: slot({}) }),
    })
    expect(dataSlots(primitive)).toEqual({ viewport: 'toast-viewport', toast: 'toast' })
  })

  it("names a primitive that reads another's definition by its own name", () => {
    const base = defineTestPrimitive(k.kernel)
    const other = k.kernel.definePrimitive({ ...base.definition, name: 'other-test' } as never) as {
      slots: Record<string, { attrs: Record<string, unknown> }>
    }
    expect(dataSlots(other)).toEqual({
      root: 'other-test',
      item: 'other-test-item',
      trigger: 'other-test-trigger',
      popup: 'other-test-popup',
    })
    expect(dataSlots(base).root).toBe('test')
  })

  it("names a primitive made by `extend` by the base's name, and a behavior's slot too", () => {
    const base = defineTestPrimitive(k.kernel)
    const extended = k.kernel.extend(base, [
      { name: 'extra', slots: { badge: { attrs: { 'data-extra': '' } } } },
    ])
    expect(dataSlots(extended)).toEqual({
      root: 'test',
      item: 'test-item',
      trigger: 'test-trigger',
      popup: 'test-popup',
      badge: 'test-badge',
    })
  })

  it("evaluates to the slot's name with the other attributes", () => {
    const instance = k.kernel.createInstance(defineTestPrimitive(k.kernel), {
      host: k.testHost.host(),
    })
    expect(instance.part('root').evaluate().attrs['data-slot']).toBe('test')
    expect(instance.part('item', { key: 1 }).evaluate({ key: 1 }).attrs['data-slot']).toBe(
      'test-item',
    )
  })

  it('throws in development when a behavior writes it, as a collision', () => {
    expect(() =>
      k.kernel.definePrimitive({
        name: 'clash',
        uses: [{ name: 'writer', slots: { root: { attrs: { 'data-slot': 'mine' } } } }],
      }),
    ).toThrow('Base UI: primitive clash: the behavior "writer" on the root slot writes "data-slot"')
  })

  it('throws in development when an escape declares it', () => {
    const { definePrimitive, names } = k.kernel
    expect(() =>
      definePrimitive({
        name: 'clash',
        uses: [
          {
            name: 'writer',
            slots: { root: { attrs: { both: names(['data-x', 'data-slot'], () => ({})) } } },
          },
        ],
      }),
    ).toThrow('writes "data-slot"')
  })
})
