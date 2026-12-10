import { beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from './kernel'

async function loadButton() {
  const k = await loadKernel()
  const module = await import('../../src/button')
  return { ...k, buttonPrimitive: module.buttonPrimitive, tags: module.buttonTags }
}

describe('buttonPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadButton>>
  beforeAll(async () => {
    s = await loadButton()
  })

  const create = (options: Record<string, unknown> = {}, env?: 'server' | 'browser') =>
    s.kernel.createInstance(s.buttonPrimitive, { host: s.testHost.host(env), options })

  it('has one pressable slot, a button, whose attribute names are listed without `names`', () => {
    expect(Object.keys(s.buttonPrimitive.slots)).toEqual(['root'])
    expect(s.tags).toEqual({ root: 'button' })
    const { root } = s.buttonPrimitive.slots
    expect(root.names).toEqual([
      'data-slot',
      'type',
      'role',
      'tabindex',
      'disabled',
      'aria-disabled',
      'data-disabled',
      'data-pending',
    ])
    expect(root.press).toHaveLength(2)
    expect(Object.keys(root.on)).toEqual(['pointerdown', 'keydown', 'keyup'])
    const escapes = Object.values(root.attrs).filter(
      (entry) => typeof entry === 'object' && entry !== null && '~names' in entry,
    )
    expect(escapes).toEqual([])
  })

  it('declares its three options with the spec defaults', () => {
    expect(s.buttonPrimitive.options).toMatchObject({
      disabled: { kind: 'boolean', default: false },
      focusableWhenDisabled: { kind: 'boolean', default: false },
      nativeButton: { kind: 'boolean', default: true },
    })
  })

  const ENABLED = { 'data-disabled': undefined, disabled: undefined }
  it.each([
    {
      name: 'a native button',
      options: {},
      attrs: { type: 'button', tabindex: '0', 'aria-disabled': undefined, ...ENABLED },
    },
    {
      name: 'a disabled native button',
      options: { disabled: true },
      attrs: { type: 'button', tabindex: '0', disabled: '', 'data-disabled': '' },
    },
    {
      name: 'a focusable native button',
      options: { focusableWhenDisabled: true },
      attrs: { type: 'button', tabindex: '0', 'aria-disabled': 'false', ...ENABLED },
    },
    {
      name: 'a focusable disabled native button',
      options: { disabled: true, focusableWhenDisabled: true },
      attrs: { type: 'button', tabindex: '0', 'aria-disabled': 'true', 'data-disabled': '' },
    },
    {
      name: 'a non-native button',
      options: { nativeButton: false },
      attrs: { role: 'button', tabindex: '0', 'aria-disabled': undefined, ...ENABLED },
    },
    {
      name: 'a disabled non-native button',
      options: { nativeButton: false, disabled: true },
      attrs: { role: 'button', tabindex: '-1', 'aria-disabled': 'true', 'data-disabled': '' },
    },
    {
      name: 'a focusable disabled non-native button',
      options: { nativeButton: false, disabled: true, focusableWhenDisabled: true },
      attrs: { role: 'button', tabindex: '0', 'aria-disabled': 'true', 'data-disabled': '' },
    },
  ])('renders $name', ({ options, attrs }) => {
    const root = s.testHost.render(create(options), 'root')
    const expected = {
      'data-slot': 'button',
      type: undefined,
      role: undefined,
      disabled: undefined,
      ...attrs,
    }
    expect(root.result.attrs).toEqual(expected)
    expect(root.result.state).toMatchObject({
      disabled: Boolean(options.disabled),
      pending: false,
    })
  })

  it('renders the same attributes on the server', () => {
    const root = s.testHost.render(create({ disabled: true }, 'server'), 'root')
    expect(root.result.attrs.disabled).toBe('')
    expect(root.result.attrs['data-disabled']).toBe('')
  })

  it('evaluates the part once per change and not for an equal update', () => {
    const instance = create()
    const root = s.testHost.render(instance, 'root')
    expect(root.renders).toBe(1)
    instance.update({ disabled: true })
    expect(root.renders).toBe(2)
    expect(root.result.attrs.disabled).toBe('')
    instance.update({ disabled: true })
    expect(root.renders).toBe(2)
    instance.update({ disabled: true, nativeButton: false })
    expect(root.renders).toBe(3)
    expect(root.result.attrs.tabindex).toBe('-1')
  })
})
