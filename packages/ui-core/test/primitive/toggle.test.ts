import { beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from './kernel'

async function loadToggle() {
  const k = await loadKernel()
  const module = await import('../../src/toggle')
  return { ...k, ...module }
}

describe('togglePrimitive', () => {
  let s: Awaited<ReturnType<typeof loadToggle>>
  beforeAll(async () => {
    s = await loadToggle()
  })

  const create = (options: Record<string, unknown> = {}, env?: 'server' | 'browser') =>
    s.kernel.createInstance(s.togglePrimitive, { host: s.testHost.host(env), options })
  const parent = (values: Partial<import('../../src/toggle').ToggleParent>) => ({
    ...s.NO_TOGGLE_PARENT,
    ...values,
  })

  it('has one pressable slot, a button, whose attribute names are listed without `names`', () => {
    expect(Object.keys(s.togglePrimitive.slots)).toEqual(['root'])
    expect(s.toggleTags).toEqual({ root: 'button' })
    const { root } = s.togglePrimitive.slots
    expect(root.names).toEqual([
      'data-slot',
      'type',
      'role',
      'tabindex',
      'disabled',
      'aria-disabled',
      'aria-pressed',
      'data-pressed',
      'data-disabled',
      'data-pending',
    ])
    expect(root.press).toHaveLength(2)
    expect(Object.keys(root.props)).toEqual(['type', 'form'])
    expect(s.togglePrimitive.capabilities).toEqual({ toggleParent: { name: 'toggleParent' } })
    const escapes = Object.values(root.attrs).filter(
      (entry) => typeof entry === 'object' && entry !== null && '~names' in entry,
    )
    expect(escapes).toEqual([])
  })

  it('declares its options with the spec defaults', () => {
    expect(s.togglePrimitive.options).toMatchObject({
      pressed: { kind: 'boolean', controlled: true, default: false },
      disabled: { kind: 'boolean', default: false },
      value: { kind: 'string' },
      nativeButton: { kind: 'boolean', default: true },
    })
  })

  it.each([
    {
      name: 'an unpressed toggle',
      options: {},
      parent: {},
      attrs: { tabindex: '0', 'aria-pressed': 'false', 'aria-disabled': undefined },
      state: { pressed: false, disabled: false, pending: false },
    },
    {
      name: 'a pressed toggle',
      options: { defaultPressed: true },
      parent: {},
      attrs: { tabindex: '0', 'aria-pressed': 'true', 'data-pressed': '' },
      state: { pressed: true, disabled: false, pending: false },
    },
    {
      name: 'a disabled toggle',
      options: { disabled: true },
      parent: {},
      attrs: { tabindex: '0', 'aria-pressed': 'false', disabled: '', 'data-disabled': '' },
      state: { pressed: false, disabled: true, pending: false },
    },
    {
      name: 'a toggle pressed by its group',
      options: { value: 'a' },
      parent: { value: ['a'], composite: true },
      attrs: { 'aria-pressed': 'true', 'data-pressed': '', 'aria-disabled': 'false' },
      state: { pressed: true, disabled: false, pending: false },
    },
    {
      name: 'a toggle its group leaves unpressed',
      options: { value: 'a', defaultPressed: true },
      parent: { value: ['b'], composite: true },
      attrs: { 'aria-pressed': 'false', 'aria-disabled': 'false' },
      state: { pressed: false, disabled: false, pending: false },
    },
    {
      name: 'a toggle disabled by its group',
      options: { value: 'a' },
      parent: { value: [], disabled: true, composite: true },
      attrs: {
        'aria-pressed': 'false',
        'aria-disabled': 'true',
        disabled: '',
        'data-disabled': '',
      },
      state: { pressed: false, disabled: true, pending: false },
    },
    {
      name: 'a toggle without a value, by its generated id',
      options: {},
      parent: { value: ['id-1'], composite: true, id: 'id-1' },
      attrs: { 'aria-pressed': 'true', 'data-pressed': '', 'aria-disabled': 'false' },
      state: { pressed: true, disabled: false, pending: false },
    },
  ])('renders $name', (row) => {
    const instance = create(row.options)
    instance.api.setParent(parent(row.parent))
    const root = s.testHost.render(instance, 'root')
    expect(root.result.attrs).toEqual({
      'data-slot': 'toggle',
      type: 'button',
      role: undefined,
      tabindex: undefined,
      disabled: undefined,
      'aria-disabled': undefined,
      'data-pressed': undefined,
      'data-disabled': undefined,
      'data-pending': undefined,
      ...row.attrs,
    })
    expect(root.result.state).toEqual(row.state)
  })

  it('renders a non-native toggle in a composite without its own tab stop', () => {
    const instance = create({ nativeButton: false, disabled: true })
    instance.api.setParent(parent({ composite: true }))
    const { attrs } = s.testHost.render(instance, 'root').result
    expect(attrs.role).toBe('button')
    expect(attrs.tabindex).toBeUndefined()
    expect(attrs['aria-disabled']).toBe('true')
  })

  it('runs `onPressedChange`, then the group with the same details, then the write', () => {
    const calls: unknown[] = []
    const onPressedChange = vi.fn((pressed: boolean, details: unknown) =>
      calls.push(['toggle', pressed, details]),
    )
    const setGroupValue = vi.fn((value: string, pressed: boolean, details: unknown) =>
      calls.push(['group', value, pressed, details]),
    )
    const instance = create({ value: 'a', onPressedChange })
    instance.api.setParent(parent({ value: [], setGroupValue }))
    expect(instance.api.toggle()).toBe(true)
    expect(calls).toHaveLength(2)
    const [[, pressed, details], [, value, groupPressed, groupDetails]] = calls as any[]
    expect([pressed, value, groupPressed]).toEqual([true, 'a', true])
    expect(groupDetails).toBe(details)
    expect(instance.state.pressed).toBe(true)
  })

  it.each([
    { name: '`onPressedChange`', inToggle: true, groupCalls: 0 },
    { name: 'the group', inToggle: false, groupCalls: 1 },
  ])('vetoes the write when $name cancels', (row) => {
    const onPressedChange = (_: boolean, details: { cancel(): void }) => {
      if (row.inToggle) details.cancel()
    }
    const setGroupValue = vi.fn((_v: string, _p: boolean, details: { cancel(): void }) =>
      details.cancel(),
    )
    const instance = create({ value: 'a', onPressedChange })
    instance.api.setParent(parent({ value: [], setGroupValue }))
    expect(instance.api.toggle()).toBe(false)
    expect(setGroupValue).toHaveBeenCalledTimes(row.groupCalls)
    expect(instance.state.pressed).toBe(false)
  })

  it('calls no group outside one and toggles its own state', () => {
    const instance = create()
    const root = s.testHost.render(instance, 'root')
    instance.api.toggle()
    expect(root.result.attrs['aria-pressed']).toBe('true')
  })

  it('renders the same attributes on the server', () => {
    const root = s.testHost.render(
      create({ defaultPressed: true, disabled: true }, 'server'),
      'root',
    )
    expect(root.result.attrs['aria-pressed']).toBe('true')
    expect(root.result.attrs.disabled).toBe('')
  })

  it('evaluates the part once per change and not for an equal parent', () => {
    const instance = create({ value: 'a' })
    const root = s.testHost.render(instance, 'root')
    expect(root.renders).toBe(1)
    const group = parent({ value: ['a'], composite: true })
    instance.api.setParent(group)
    expect(root.renders).toBe(2)
    instance.api.setParent({ ...group })
    expect(root.renders).toBe(2)
    instance.update({ value: 'a', disabled: true })
    expect(root.renders).toBe(3)
  })
})
