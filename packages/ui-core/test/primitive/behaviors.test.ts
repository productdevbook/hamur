import { beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from './kernel'
import { defineTestPrimitive } from './fixture'

const writer = (name: string, attribute: string) => ({
  name,
  slots: { root: { attrs: { [attribute]: name } } },
})
const handler = (label: string) => vi.fn().mockName(label)
const checked = (state: { checked: boolean }) => state.checked
const labelable = () => 'input'

describe('behaviors', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  beforeAll(async () => {
    k = await loadKernel()
  })

  it('throws in development when two behaviors write one attribute name', () => {
    const { definePrimitive } = k.kernel
    expect(() =>
      definePrimitive({
        name: 'clash',
        uses: [writer('first', 'data-x'), writer('second', 'data-x')],
      }),
    ).toThrow(
      'Base UI: primitive clash: the behaviors "first" and "second" both write "data-x" on the root slot.',
    )
  })

  it("lets the slot's own entry win over a behavior's", () => {
    const { definePrimitive, createInstance } = k.kernel
    const primitive = definePrimitive({
      name: 'own',
      uses: [writer('first', 'data-x')],
      slots: (slot) => ({ root: slot({ attrs: { 'data-x': 'own' } }) }),
    })
    const instance = createInstance(primitive, { host: k.testHost.host() })
    expect(instance.part('root').evaluate().attrs).toEqual({ 'data-slot': 'own', 'data-x': 'own' })
    expect(primitive.slots.root.names).toEqual(['data-slot', 'data-x'])
  })

  it('throws in development when an option is declared twice', () => {
    const { definePrimitive, defineOptions, opt } = k.kernel
    const options = defineOptions({ open: opt.boolean() })
    expect(() =>
      definePrimitive({ name: 'twice', uses: [{ name: 'a', options }], options }),
    ).toThrow('Base UI: primitive twice: the option "open" is declared twice.')
  })

  it('chains `on`, `press` and `bind` in `uses` order, the slot last', () => {
    const { definePrimitive } = k.kernel
    const [first, second, own] = [handler('first'), handler('second'), handler('own')]
    const primitive = definePrimitive({
      name: 'order',
      uses: [
        { name: 'first', slots: { root: { on: { keydown: first }, press: first, bind: first } } },
        {
          name: 'second',
          slots: { root: { on: { keydown: second }, press: second, bind: second } },
        },
      ],
      slots: (slot) => ({ root: slot({ on: { keydown: own }, press: own, bind: own }) }),
    })
    const { root } = primitive.slots
    expect(root.on.keydown).toEqual([first, second, own])
    expect(root.press).toEqual([first, second, own])
    expect(root.bind).toEqual([first, second, own])
  })

  it("merges the behaviors' state and api into the instance", () => {
    const { definePrimitive, createInstance } = k.kernel
    const counter = {
      name: 'counter',
      state: () => ({ count: 1 }),
      api: (context: any) => ({ increment: () => context.set('count', context.state.count + 1) }),
    }
    const primitive = definePrimitive({
      name: 'merged',
      uses: [counter],
      api: (context) => ({ double: () => context.set('count', context.state.count * 2) }),
    })
    const instance = createInstance(primitive, { host: k.testHost.host() })
    instance.api.increment()
    instance.api.double()
    expect(instance.state.count).toBe(4)
  })

  it('declares the hiddenInput and fieldControl capabilities', () => {
    const { definePrimitive, defineOptions, opt, fieldControl, hiddenInput } = k.kernel
    const primitive = definePrimitive({
      name: 'switch',
      options: defineOptions({ checked: opt.boolean({ controlled: true, default: false }) }),
      uses: [
        fieldControl({ input: 'input', value: checked, labelable }),
        hiddenInput({ type: 'checkbox', key: 'checked', checked, uncheckedValue: () => 'off' }),
      ],
    })
    expect(primitive.capabilities).toEqual({
      fieldControl: {
        name: 'fieldControl',
        slot: 'root',
        value: checked,
        labelable,
        ariaLabelWins: true,
      },
      hiddenInput: { name: 'hiddenInput', control: 'root', slots: ['uncheckedInput', 'input'] },
    })
    expect(Object.keys(primitive.slots)).toEqual([
      'root',
      'fieldLabel',
      'fieldDescription',
      'input',
      'uncheckedInput',
    ])
  })

  it("extends a primitive with a behavior's handler, attribute and slot, leaving the base as it was", () => {
    const base = defineTestPrimitive(k.kernel)
    const keydown = vi.fn()
    const extended = k.internals.extend(base, [
      {
        name: 'extra',
        api: () => ({ ping: () => 'pong' }),
        slots: {
          root: { attrs: { 'data-extended': '' }, on: { keydown } },
          badge: { attrs: { role: 'status' } },
        },
      },
    ])
    const host = k.testHost.host()
    const instance = k.kernel.createInstance(extended, { host })
    expect(instance.part('root').evaluate().attrs['data-extended']).toBe('')
    expect(extended.slots.root.on.keydown).toEqual([keydown])
    expect(instance.part('badge').evaluate().attrs).toEqual({
      'data-slot': 'test-badge',
      role: 'status',
    })
    expect(instance.api.ping()).toBe('pong')
    expect(instance.api.toggle()).toBe(true)

    const plain = k.kernel.createInstance(base, { host })
    expect(plain.part('root').evaluate().attrs).not.toHaveProperty('data-extended')
    expect(base.slots.root.on).toEqual({})
    expect(base.slots).not.toHaveProperty('badge')
    expect(plain.api).not.toHaveProperty('ping')
  })
})
