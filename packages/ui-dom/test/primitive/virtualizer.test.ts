// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const items = Array.from({ length: 40 }, (_, index) => `Item ${index}`)

describe('virtualizerPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let virtualizer: typeof import('../../src/virtualizer')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    virtualizer = await import('../../src/virtualizer')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}) =>
    k.kernel.createInstance(virtualizer.virtualizerPrimitive, {
      host: k.testHost.host(),
      options: { items, ...options },
    })
  const render = (
    instance: ReturnType<typeof create>,
    slot: string,
    tag: string,
    props: Record<string, unknown> = {},
    parent?: Element,
  ) => {
    const part = mount(instance as never, slot, { tag, props, container: () => parent })
    unmounts.push(part.unmount)
    return part
  }
  const view = (instance: ReturnType<typeof create>) =>
    virtualizer.getVirtualizerPartView(instance.state as never, instance.options as never)

  it('draws the initial rows before it is mounted, as the server does', () => {
    const instance = create({ initialItemCount: 5 })
    const { snapshot, collection } = view(instance)
    expect(collection).toHaveLength(40)
    expect(snapshot.mounted).toBe(false)
    expect(snapshot.sections.flatMap((section) => section.rows.map((row) => row.index))).toEqual([
      0, 1, 2, 3, 4,
    ])
  })

  it('writes the empty and orientation attributes and the total size on the Root', async () => {
    const instance = create({ items: [], orientation: 'horizontal' })
    const root = render(instance, 'root', 'div').element
    await flush()
    expect(root.hasAttribute('data-empty')).toBe(true)
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    expect(root.getAttribute('style')).toContain('--total-size')
  })

  it('places a row by its index and measures it under its key while windowed', () => {
    const instance = create()
    const root = render(instance, 'root', 'div').element
    const [row] = view(instance).snapshot.sections[0].rows
    const measure = vi.spyOn(view(instance).controller, 'measureRef')
    const element = render(
      instance,
      'row',
      'div',
      { key: row.key, row, measured: true },
      root,
    ).element
    expect(element.getAttribute('role')).toBe('presentation')
    expect(element.getAttribute('data-index')).toBe('0')
    expect(measure).toHaveBeenCalledWith(row.key)
  })

  it('names a group by its header id and hides the table padding rows', () => {
    const instance = create({ layout: 'table' })
    const group = render(instance, 'group', 'div', { key: 'g0', labelledBy: 'header-0' }).element
    expect(group.getAttribute('role')).toBe('group')
    expect(group.getAttribute('aria-labelledby')).toBe('header-0')
    const before = render(instance, 'padding', 'tr', { key: 'before' }).element
    expect(before.getAttribute('aria-hidden')).toBe('true')
    expect(before.getAttribute('style')).toBe('height: 0;')
  })

  it('assigns the actions while the Root is bound', async () => {
    const actionsRef = { current: null as unknown }
    const instance = create({ actionsRef })
    const root = render(instance, 'root', 'div')
    await flush()
    expect(typeof (actionsRef.current as { scrollToIndex: unknown }).scrollToIndex).toBe('function')
    root.unmount()
    expect(actionsRef.current).toBe(null)
  })
})
