// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadCheckbox() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const group = await import('@hamur/ui-core/checkbox-group')
  const events = await import('@hamur/ui-core/events')
  const module = await import('../../src/checkbox')
  return { ...k, kernel, ...group, ...events, ...module }
}

describe('checkboxPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadCheckbox>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadCheckbox()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
  })

  const create = (options: Record<string, unknown> = {}, env?: 'server' | 'browser') =>
    s.kernel.createInstance(s.checkboxPrimitive, { host: s.testHost.host(env), options })
  const createGroup = (options: Record<string, unknown> = {}) =>
    s.kernel.createInstance(s.checkboxGroupPrimitive, { host: s.testHost.host(), options })
  const api = (instance: ReturnType<typeof create>) =>
    instance.api as unknown as import('../../src/checkbox').CheckboxApi
  const dom = (instance: ReturnType<typeof create>) => {
    const parts = {
      root: mount(instance, 'root'),
      input: mount(instance, 'input', { tag: 'input' }),
    }
    unmounts.push(parts.root.unmount, parts.input.unmount)
    return {
      root: parts.root.element,
      input: parts.input.element as HTMLInputElement,
    }
  }
  const inGroup = (group: ReturnType<typeof createGroup>, options: Record<string, unknown>) => {
    const checkbox = create(options)
    api(checkbox).setParent(group, false)
    return { checkbox, ...dom(checkbox) }
  }

  it('has a root, an indicator, the hidden inputs and the `checkboxIndicator` capability', () => {
    expect(s.checkboxTags).toEqual({ root: 'span', indicator: 'span' })
    const { root, indicator } = s.checkboxPrimitive.slots
    expect(root.names).toEqual(
      expect.arrayContaining([
        'role',
        'aria-checked',
        'aria-readonly',
        'aria-required',
        'aria-controls',
        'data-parent',
        'data-checked',
        'data-unchecked',
        'data-indeterminate',
      ]),
    )
    expect(Object.keys(indicator.props)).toEqual(['keepMounted'])
    expect(s.checkboxPrimitive.capabilities).toEqual(
      expect.objectContaining({
        checkboxIndicator: { name: 'checkboxIndicator', slots: ['indicator'] },
      }),
    )
  })

  it('ticks through the hidden input on a root click and reports it', () => {
    const onCheckedChange = vi.fn()
    const { root, input } = dom(create({ onCheckedChange }))
    root.click()
    expect(root.getAttribute('aria-checked')).toBe('true')
    expect(root.hasAttribute('data-checked')).toBe(true)
    expect(input.checked).toBe(true)
    expect(onCheckedChange).toHaveBeenCalledTimes(1)
    expect(onCheckedChange.mock.calls[0][0]).toBe(true)
  })

  it('keeps the tick when `onCheckedChange` cancels, and ignores a read-only root', () => {
    const { root, input } = dom(
      create({ onCheckedChange: (_: boolean, details: { cancel(): void }) => details.cancel() }),
    )
    root.click()
    expect(root.getAttribute('aria-checked')).toBe('false')
    expect(input.checked).toBe(false)
    const readOnly = dom(create({ readOnly: true }))
    readOnly.root.click()
    expect(readOnly.root.getAttribute('aria-checked')).toBe('false')
  })

  it('renders `mixed` and sets the input`s `indeterminate` property', () => {
    const { root, input } = dom(create({ indeterminate: true }))
    expect(root.getAttribute('aria-checked')).toBe('mixed')
    expect(input.indeterminate).toBe(true)
  })

  it('reads its tick from the group`s value and writes a press into it, with one details object', () => {
    const onValueChange = vi.fn()
    const group = createGroup({ defaultValue: ['fuji'], onValueChange })
    const fuji = inGroup(group, { value: 'fuji' })
    const onCheckedChange = vi.fn()
    const gala = inGroup(group, { value: 'gala', onCheckedChange })
    expect(fuji.root.getAttribute('aria-checked')).toBe('true')
    expect(gala.root.getAttribute('aria-checked')).toBe('false')
    gala.root.click()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual(['fuji', 'gala'])
    expect(onValueChange.mock.calls[0][1]).toBe(onCheckedChange.mock.calls[0][1])
    expect(group.state.value).toEqual(['fuji', 'gala'])
    expect(gala.root.getAttribute('aria-checked')).toBe('true')
  })

  it('keeps the group`s value when the checkbox`s `onCheckedChange` cancels', () => {
    const onValueChange = vi.fn()
    const group = createGroup({ defaultValue: [], onValueChange })
    const fuji = inGroup(group, {
      value: 'fuji',
      onCheckedChange: (_: boolean, details: { cancel(): void }) => details.cancel(),
    })
    fuji.root.click()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(group.state.value).toEqual([])
    expect(fuji.root.getAttribute('aria-checked')).toBe('false')
  })

  it('makes a parent checkbox tick all, none and the children`s last value', () => {
    const group = createGroup({ defaultValue: ['fuji'], allValues: ['fuji', 'gala'] })
    const parent = inGroup(group, { parent: true })
    const fuji = inGroup(group, { value: 'fuji' })
    const gala = inGroup(group, { value: 'gala' })
    expect(parent.root.getAttribute('aria-checked')).toBe('mixed')
    expect(fuji.root.getAttribute('aria-checked')).toBe('true')
    parent.root.click()
    expect(group.state.value).toEqual(['fuji', 'gala'])
    expect(parent.root.getAttribute('aria-checked')).toBe('true')
    parent.root.click()
    expect(group.state.value).toEqual([])
    expect(gala.root.getAttribute('aria-checked')).toBe('false')
    parent.root.click()
    expect(group.state.value).toEqual(['fuji'])
  })

  it('takes a `null` group `defaultValue` as an empty value', () => {
    expect(createGroup({ defaultValue: null }).state.value).toEqual([])
    expect(createGroup({ value: null }).state.value).toBeNull()
  })

  it('takes the group`s and the Field.Item`s `disabled`', () => {
    const group = createGroup({ disabled: true })
    const fuji = inGroup(group, { value: 'fuji' })
    expect(fuji.root.getAttribute('aria-disabled')).toBe('true')
    const item = create({ value: 'gala' })
    api(item).setParent(undefined, true)
    const parts = dom(item)
    expect(parts.root.getAttribute('aria-disabled')).toBe('true')
    parts.root.click()
    expect(parts.root.getAttribute('aria-checked')).toBe('false')
  })

  it('evaluates each part once per press, and each checkbox once per group change', () => {
    const instance = create()
    const root = s.testHost.render(instance, 'root')
    const input = s.testHost.render(instance, 'input')
    const indicator = s.testHost.render(instance, 'indicator', { keepMounted: true })
    const counts = () => [root.renders, input.renders, indicator.renders]
    const before = counts()
    api(instance).changeHiddenInput(true, new Event('change'))
    expect(counts()).toEqual(before.map((n) => n + 1))
    expect(root.result.attrs['aria-checked']).toBe('true')

    const group = createGroup({ defaultValue: [] })
    const children = ['fuji', 'gala'].map((value) => {
      const checkbox = create({ value })
      api(checkbox).setParent(group, false)
      return s.testHost.render(checkbox, 'root')
    })
    const childCounts = () => children.map((child) => child.renders)
    const start = childCounts()
    const groupApi =
      group.api as unknown as import('@hamur/ui-core/checkbox-group').CheckboxGroupApi
    groupApi.setValue(['fuji'], s.createChangeEventDetails('none') as never)
    expect(childCounts()).toEqual(start.map((n) => n + 1))
    expect(children[0].result.attrs['aria-checked']).toBe('true')
  })

  it('renders the server markup of a ticked checkbox in a group', () => {
    const group = createGroup({ defaultValue: ['fuji'] })
    const checkbox = create({ value: 'fuji' }, 'server')
    api(checkbox).setParent(group, false)
    const root = s.testHost.render(checkbox, 'root')
    const input = s.testHost.render(checkbox, 'input')
    expect(root.result.attrs).toMatchObject({ role: 'checkbox', 'aria-checked': 'true' })
    expect(input.result.attrs).toMatchObject({ type: 'checkbox', checked: '', value: 'fuji' })
  })
})
