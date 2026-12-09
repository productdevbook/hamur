import { beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from './kernel'
import { defineTestPrimitive } from './fixture'
import type { Calls } from './fixture'

describe('parts', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  beforeAll(async () => {
    k = await loadKernel()
  })

  const setup = (options: Record<string, unknown> = {}) => {
    const calls: Calls = new Map()
    const primitive = defineTestPrimitive(k.kernel, calls)
    const instance = k.kernel.createInstance(primitive, { host: k.testHost.host(), options })
    return { calls, primitive, instance }
  }

  it("lists the root's attribute names without evaluating any of them", () => {
    const { calls, primitive } = setup()
    expect(primitive.slots.root.names).toEqual([
      'data-slot',
      'role',
      'aria-checked',
      'data-disabled',
      'aria-orientation',
      'data-orientation',
    ])
    expect(primitive.slots.root.liveNames).toEqual(['data-pointer'])
    expect(calls.size).toBe(0)
  })

  it('evaluates attrs, present and state with no DOM', () => {
    expect(typeof document).toBe('undefined')
    expect(typeof window).toBe('undefined')
    const { instance } = setup({ defaultChecked: true })
    expect(instance.part('root').evaluate()).toEqual({
      attrs: {
        'data-slot': 'test',
        role: 'switch',
        'aria-checked': 'true',
        'data-disabled': undefined,
        'aria-orientation': 'horizontal',
        'data-orientation': 'horizontal',
      },
      present: true,
      state: { checked: true, disabled: false },
    })
    expect(instance.part('popup').evaluate().present).toBe(false)
    expect(instance.part('item', { key: 3 }).evaluate({ key: 3 }).attrs).toEqual({
      'data-slot': 'test-item',
      'data-highlighted': undefined,
    })
  })

  it('keeps the props of its last evaluation, defaults filled', () => {
    const { instance } = setup()
    const item = instance.part('item', { key: 3 })
    expect(item.props).toBe(undefined)
    item.evaluate({ key: 3, extra: 'a' })
    expect(item.props).toEqual({ key: 3, extra: 'a' })
    item.evaluate({ key: 3, extra: 'b' })
    expect(instance.part('item', { key: 3 }).props).toEqual({ key: 3, extra: 'b' })
    expect(instance.part('item', { key: 4 }).props).toBe(undefined)
  })

  it('throws in development when an escape writes a name it did not declare', () => {
    const { definePrimitive, names, createInstance } = k.kernel
    const primitive = definePrimitive({
      name: 'escape',
      slots: (slot) => ({
        root: slot({ attrs: { all: names(['data-a'], () => ({ 'data-a': '', 'data-b': '' })) } }),
      }),
    })
    const instance = createInstance(primitive, { host: k.testHost.host() })
    expect(() => instance.part('root').evaluate()).toThrow(
      'Base UI: primitive escape: the escape "all" wrote "data-b", which its `names` do not declare.',
    )
  })

  it('evaluates each attribute of a part at most once per update', () => {
    const { calls, instance } = setup({ checked: false })
    const root = k.testHost.render(instance, 'root')
    expect(root.renders).toBe(1)
    const before = new Map(calls)
    instance.update({ checked: true, disabled: true, orientation: 'vertical' })
    expect(root.renders).toBe(2)
    for (const name of ['root:aria-checked', 'root:data-disabled', 'root:orientation']) {
      expect(calls.get(name)! - before.get(name)!).toBe(1)
    }
    expect(root.result.attrs['aria-checked']).toBe('true')
    expect(root.result.attrs['data-orientation']).toBe('vertical')
    expect(root.result.state).toEqual({ checked: true, disabled: true })
  })

  it('notifies at most 2 parts when the highlight moves in a 1,000-item list', () => {
    const { calls, instance } = setup()
    const items = Array.from({ length: 1000 }, (_, key) =>
      k.testHost.render(instance, 'item', { key }),
    )
    const notified = () => items.reduce((sum, item) => sum + item.notified, 0)
    instance.api.highlight(500)
    expect(notified()).toBe(1)
    const evaluations = calls.get('item:data-highlighted')!
    instance.api.highlight(501)
    expect(notified()).toBe(3)
    expect(calls.get('item:data-highlighted')! - evaluations).toBe(2)
    expect(items[500].result.attrs['data-highlighted']).toBe(undefined)
    expect(items[501].result.attrs['data-highlighted']).toBe('')
  })

  it('renders no part on a change only `live` reads', () => {
    const { instance } = setup()
    const root = k.testHost.render(instance, 'root')
    const writes: (string | undefined)[] = []
    instance.watch((tracker) => {
      writes.push(instance.part('root').live(undefined, tracker)['data-pointer'])
    })
    instance.api.point(4)
    expect(writes).toEqual(['0', '4'])
    expect(root.renders).toBe(1)
  })

  describe('keyed parts', () => {
    it('forgets a key a microtask after the last hold on it is released', async () => {
      const { instance } = setup()
      const item = instance.part('item', { key: 3 })
      const first = item.retain()
      const second = item.retain()
      first()
      await Promise.resolve()
      expect(instance.part('item', { key: 3 })).toBe(item)
      second()
      expect(instance.part('item', { key: 3 })).toBe(item)
      await Promise.resolve()
      expect(instance.part('item', { key: 3 })).not.toBe(item)
    })

    it('keeps a key held again in the same task', async () => {
      const { instance } = setup()
      const item = instance.part('item', { key: 3 })
      item.retain()()
      const release = instance.part('item', { key: 3 }).retain()
      await Promise.resolve()
      expect(instance.part('item', { key: 3 })).toBe(item)
      release()
    })

    it('puts a forgotten part back in its slot when a renderer evaluates it again', async () => {
      const { instance } = setup()
      const item = instance.part('item', { key: 3 })
      item.retain()()
      await Promise.resolve()
      item.evaluate({ key: 3 })
      expect(instance.part('item', { key: 3 })).toBe(item)
    })

    it('keeps the keyed state cells a watch reads when their key is forgotten', async () => {
      const { instance } = setup()
      const shown = k.testHost.render(instance, 'item', { key: 3 })
      expect(shown.result.attrs['data-highlighted']).toBe(undefined)
      instance.part('item', { key: 3 }).retain()()
      await Promise.resolve()
      instance.api.highlight(3)
      expect(shown.result.attrs['data-highlighted']).toBe('')
    })
  })

  it('re-renders a part when what decides its presence changes', () => {
    const { instance } = setup()
    const popup = k.testHost.render(instance, 'popup')
    expect(popup.result.present).toBe(false)
    instance.api.setOpen(true)
    expect(popup.result.present).toBe(true)
    expect(popup.renders).toBe(2)
  })
})
