import { beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from './kernel'

describe('withBehavior', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  beforeAll(async () => {
    k = await loadKernel()
  })

  const setup = () => {
    const { defineBehavior, defineOptions, definePrimitive, opt } = k.kernel
    const order: string[] = []
    const base = definePrimitive({
      name: 'base',
      options: defineOptions({ open: opt.boolean({ controlled: true, default: false }) }),
      uses: [{ name: 'first', slots: { trigger: { press: () => order.push('first') } } }],
      slots: (slot) => ({
        trigger: slot({
          attrs: { 'aria-expanded': 'false' },
          press: () => order.push('own'),
          bind: () => () => order.push('own cleanup'),
        }),
      }),
    })
    const tracked = defineBehavior({
      name: 'tracked',
      options: defineOptions({ label: opt.string({ default: 'trigger' }) }),
      state: () => ({ opens: 0 }),
      api: (context) => ({ countOpen: () => context.set('opens', context.state.opens + 1) }),
      slots: (slot) => ({
        trigger: slot({
          attrs: { 'data-tracked': (_, options) => options.label },
          press: () => order.push('tracked'),
          bind: () => () => order.push('tracked cleanup'),
        }),
        count: slot({ attrs: { 'data-count': (state) => String(state.opens) } }),
      }),
    })
    return { base, tracked, order }
  }

  it("merges the behavior's options, state, api, attributes and slots", () => {
    const { base, tracked } = setup()
    const extended = k.kernel.withBehavior(base, tracked)
    const instance = k.kernel.createInstance(extended, {
      host: k.testHost.host(),
      options: { label: 'menu' },
    })
    expect(instance.part('trigger').evaluate().attrs).toEqual({
      'data-slot': 'base-trigger',
      'aria-expanded': 'false',
      'data-tracked': 'menu',
    })
    instance.api.countOpen()
    expect(instance.part('count').evaluate().attrs).toEqual({
      'data-slot': 'base-count',
      'data-count': '1',
    })
  })

  it("runs the behavior's press and bind after the base's own, the base's behaviors first", () => {
    const { base, tracked, order } = setup()
    const { trigger } = k.kernel.withBehavior(base, tracked).slots
    for (const press of trigger.press) press({} as never, {} as never)
    const cleanups = trigger.bind.map((bind) => bind({} as never, {} as never))
    for (const cleanup of cleanups.reverse()) cleanup?.()
    expect(order).toEqual(['first', 'own', 'tracked', 'tracked cleanup', 'own cleanup'])
  })

  it('leaves the base as it was', () => {
    const { base, tracked } = setup()
    const before = { ...base.slots.trigger, on: { ...base.slots.trigger.on } }
    const options = { ...base.options }
    k.kernel.withBehavior(base, tracked)
    expect(base.slots.trigger).toEqual(before)
    expect(base.slots).not.toHaveProperty('count')
    expect(base.options).toEqual(options)
  })

  it('throws in development when a behavior writes an attribute the base writes', () => {
    const { base } = setup()
    const writer = k.kernel.defineBehavior({
      name: 'writer',
      slots: { trigger: { attrs: { 'aria-expanded': 'true' } } },
    })
    expect(() => k.kernel.withBehavior(base, writer)).toThrow(
      'Base UI: primitive base: the behavior "writer" writes "aria-expanded" on the trigger slot, ' +
        'which base already writes.',
    )
  })
})
