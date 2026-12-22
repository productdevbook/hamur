// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const keydown = (element: Element, key: string) =>
  element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))

describe('treePrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let tree: typeof import('../../src/tree')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    tree = await import('../../src/tree')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}) =>
    k.kernel.createInstance(tree.treePrimitive, { host: k.testHost.host(), options })
  const render = (
    instance: unknown,
    slot: string,
    tag: string,
    props: Record<string, unknown> = {},
    parent?: Element,
  ) => {
    const part = mount(instance as never, slot, { tag, props, container: () => parent })
    unmounts.push(part.unmount)
    return part
  }
  /** A Root with the items `a` and `b`, and `a1` under `a` (inside no Group: a flat registry). */
  const files = (options: Record<string, unknown> = {}) => {
    const instance = create(options)
    const root = render(instance, 'root', 'div', { 'aria-label': 'Files' }).element
    const item = (value: string, parent: string | null, level: number) => {
      const element = render(
        instance,
        'item',
        'div',
        { key: value, value, parent, level, contentId: `content-${value}` },
        root,
      ).element
      const row = { key: value, value, level, active: false, contentId: `content-${value}` }
      const content = render(instance, 'itemContent', 'div', { key: `c-${value}`, row }, element)
      const text = render(instance, 'itemText', 'span', { key: `t-${value}`, row }, content.element)
      text.element.textContent = value
      return { element, row, content: content.element }
    }
    const items = { a: item('a', null, 1), a1: item('a1', 'a', 2), b: item('b', null, 1) }
    const empty = render(instance, 'empty', 'div', {}, root)
    render(instance, 'status', 'div')
    return { instance, root, items, empty }
  }

  it('renders the tree and its items, with the first item as the tab stop', async () => {
    const { root, items, empty } = files()
    await flush()
    expect(root.getAttribute('role')).toBe('tree')
    expect(root.getAttribute('aria-orientation')).toBe('vertical')
    expect(items.a.element.getAttribute('role')).toBe('treeitem')
    expect(items.a.element.getAttribute('aria-level')).toBe('1')
    expect(items.a1.element.getAttribute('aria-level')).toBe('2')
    expect(items.a.element.getAttribute('aria-labelledby')).toBe('content-a')
    expect(items.a.content.id).toBe('content-a')
    expect(items.a.content.getAttribute('style')).toContain('--tree-item-level:1')
    expect(items.a.element.getAttribute('tabindex')).toBe('0')
    expect(items.b.element.getAttribute('tabindex')).toBe('-1')
    expect(empty.element.isConnected).toBe(false)
  })

  it('selects an item on a click and reports it with the item in the details', async () => {
    const onValueChange = vi.fn()
    const { items } = files({ onValueChange })
    await flush()
    items.b.element.click()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('b')
    expect(onValueChange.mock.calls[0][1].item).toBe('b')
    await flush()
    expect(items.b.element.getAttribute('aria-selected')).toBe('true')
    expect(items.b.element.hasAttribute('data-selected')).toBe(true)
  })

  it('opens a parent with ArrowRight through onExpandedChange', async () => {
    const onExpandedChange = vi.fn()
    const { items } = files({ onExpandedChange })
    await flush()
    expect(items.a.element.getAttribute('aria-expanded')).toBe('false')
    items.a.element.focus()
    keydown(items.a.element, 'ArrowRight')
    expect(onExpandedChange).toHaveBeenCalledTimes(1)
    expect(onExpandedChange.mock.calls[0][0]).toEqual(['a'])
    await flush()
    expect(items.a.element.getAttribute('aria-expanded')).toBe('true')
    expect(items.a.element.hasAttribute('data-expanded')).toBe(true)
  })

  it('opens a Group with its item and keeps it out of the DOM while closed', async () => {
    const instance = create({ defaultExpanded: [] })
    const root = render(instance, 'root', 'div', { 'aria-label': 'Files' }).element
    const item = render(
      instance,
      'item',
      'div',
      { key: 'a', value: 'a', parent: null, level: 1 },
      root,
    )
    const row = { key: 'a', value: 'a', level: 1, active: false, contentId: '' }
    const api = instance.api as unknown as { registerGroup(key: string): () => void }
    unmounts.push(api.registerGroup('a'))
    const group = k.kernel.createInstance(tree.treeGroupPrimitive, {
      host: k.testHost.host(),
      options: { root: instance, row },
    })
    const panel = render(group, 'panel', 'div', {}, root)
    await flush()
    expect(panel.element.isConnected).toBe(false)
    item.element.focus()
    keydown(item.element, 'ArrowRight')
    await flush()
    expect(panel.element.isConnected).toBe(true)
    expect(panel.element.getAttribute('role')).toBe('group')
    expect(panel.element.hasAttribute('data-open')).toBe(true)
  })

  it("hears its form's reset after the Root unbinds, until the instance is destroyed", async () => {
    const onValueChange = vi.fn()
    const instance = create({ defaultValue: 'a', onValueChange })
    const form = document.createElement('form')
    const input = document.createElement('input')
    form.append(input)
    document.body.append(form)
    const root = mount(instance as never, 'root', { tag: 'div', props: { 'aria-label': 'Files' } })
    await flush()
    const api = instance.api as unknown as {
      controller: { syncForm(input: HTMLInputElement | null): void }
      setValue(value: unknown, details: object): boolean
    }
    api.controller.syncForm(input)
    const details = { reason: 'none', event: new Event('change'), isCanceled: false }
    api.setValue('b', details)
    // TreeSelect's tree is the root slot inside its popup: closing the popup unbinds it.
    root.unmount()
    form.reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(onValueChange).toHaveBeenLastCalledWith('a', expect.anything())

    api.setValue('b', details)
    onValueChange.mockClear()
    instance.destroy()
    form.reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('shows Empty once the Root is bound with no items', async () => {
    const instance = create()
    const root = render(instance, 'root', 'div', { 'aria-label': 'Files' }).element
    const empty = render(instance, 'empty', 'div', {}, root)
    await flush()
    expect(root.hasAttribute('data-empty')).toBe(true)
    expect(empty.element.isConnected).toBe(true)
  })
})
