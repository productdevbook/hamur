import { beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from './kernel'

async function loadSwitch() {
  const k = await loadKernel()
  const module = await import('../../src/switch')
  return {
    ...k,
    kernel: await import('../../src/primitive'),
    switchPrimitive: module.switchPrimitive,
  }
}

const ROOT_NAMES = [
  'data-slot',
  'id',
  'aria-labelledby',
  'aria-describedby',
  'aria-invalid',
  'data-touched',
  'data-dirty',
  'data-filled',
  'data-focused',
  'data-valid',
  'data-invalid',
  'role',
  'aria-checked',
  'aria-readonly',
  'aria-required',
  'aria-disabled',
  'tabindex',
  'type',
  'disabled',
  'data-checked',
  'data-unchecked',
  'data-disabled',
  'data-readonly',
  'data-required',
  'data-pending',
]

describe('switchPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadSwitch>>
  beforeAll(async () => {
    s = await loadSwitch()
  })

  const create = (options: Record<string, unknown> = {}) =>
    s.kernel.createInstance(s.switchPrimitive, { host: s.testHost.host(), options })

  it("lists the root's attribute names without evaluating them, none through `names`", () => {
    const { root } = s.switchPrimitive.slots
    expect(root.names).toEqual(ROOT_NAMES)
    const escapes = Object.values(root.attrs).filter(
      (entry) => typeof entry === 'object' && '~names' in entry,
    )
    expect(escapes).toEqual([])
  })

  it('declares the Field references as `ref` entries', () => {
    const { attrs } = s.switchPrimitive.slots.root
    expect(attrs['aria-labelledby']).toMatchObject({ '~ref': 'fieldLabel' })
    expect(attrs['aria-describedby']).toMatchObject({ '~ref': 'fieldDescription' })
  })

  it('renders the unchecked state', () => {
    const root = s.testHost.render(create(), 'root')
    expect(root.result.attrs).toMatchObject({
      role: 'switch',
      'aria-checked': 'false',
      tabindex: '0',
      'data-unchecked': '',
    })
    expect(root.result.attrs['data-checked']).toBe(undefined)
    expect(root.result.attrs['aria-labelledby']).toBe(undefined)
  })

  it('toggles through the api and calls onCheckedChange with its details', () => {
    const onCheckedChange = vi.fn()
    const instance = create({ onCheckedChange })
    const root = s.testHost.render(instance, 'root')
    instance.api.toggle()
    expect(root.result.attrs['aria-checked']).toBe('true')
    expect(root.result.state).toMatchObject({ checked: true, disabled: false })
    expect(onCheckedChange).toHaveBeenCalledWith(true, expect.objectContaining({ reason: 'none' }))
  })

  it('keeps a controlled value', () => {
    const instance = create({ checked: false })
    instance.api.toggle()
    expect(instance.state.checked).toBe(false)
  })

  it('names the Field label and description the renderer registers, and nothing without them', () => {
    const instance = create()
    const root = s.testHost.render(instance, 'root')
    expect(root.result.attrs['aria-labelledby']).toBe(undefined)
    const unregister = instance.part('fieldLabel' as never).register('author-label')
    instance.part('fieldDescription' as never).register('description')
    expect(root.result.attrs['aria-labelledby']).toBe('author-label')
    expect(root.result.attrs['aria-describedby']).toBe('description')
    unregister()
    expect(root.result.attrs['aria-labelledby']).toBe(undefined)
  })

  it('takes the Field state: disabled, name, ids and the data attributes', () => {
    const instance = create({ name: 'own' })
    const root = s.testHost.render(instance, 'root')
    const input = s.testHost.render(instance, 'input')
    instance.api.setField({
      ...s.kernel.FIELD_STATE,
      disabled: true,
      name: 'field',
      touched: true,
      valid: false,
      id: 'control',
      controlId: 'labelable',
    })
    expect(root.result.attrs).toMatchObject({
      id: 'control',
      'data-disabled': '',
      'aria-disabled': 'true',
      'data-touched': '',
      'data-invalid': '',
    })
    expect(root.result.attrs['aria-invalid']).toBe(undefined)
    expect(input.result.attrs).toMatchObject({ id: 'labelable', name: 'field', disabled: '' })
    expect(root.result.state).toMatchObject({ disabled: true, touched: true, valid: false })
  })

  it('puts the labelable id on the root of a native button', () => {
    const instance = create({ nativeButton: true })
    instance.api.setField({ ...s.kernel.FIELD_STATE, id: 'control', controlId: 'labelable' })
    expect(s.testHost.render(instance, 'root').result.attrs).toMatchObject({
      id: 'labelable',
      type: 'button',
    })
    expect(s.testHost.render(instance, 'input').result.attrs.id).toBe(undefined)
  })

  it('renders the unchecked value input only while off with a name', () => {
    const instance = create({ name: 'n', uncheckedValue: 'off' })
    const unchecked = s.testHost.render(instance, 'uncheckedInput')
    expect(unchecked.result.present).toBe(true)
    expect(unchecked.result.attrs).toMatchObject({ type: 'hidden', name: 'n', value: 'off' })
    instance.api.toggle()
    expect(unchecked.result.present).toBe(false)
  })

  it('pins an unnamed hidden input at zero size and sizes a named one', () => {
    const unnamed = s.testHost.render(create(), 'input').result.attrs
    expect(unnamed).toMatchObject({ type: 'checkbox', tabindex: '-1', 'aria-hidden': 'true' })
    expect(unnamed.style).toContain('width:0;height:0')
    expect(s.testHost.render(create({ name: 'n' }), 'input').result.attrs.style).toContain(
      'width:1px;height:1px',
    )
  })
})
