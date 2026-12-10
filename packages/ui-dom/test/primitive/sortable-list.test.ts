// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const FRUITS = ['apples', 'bananas', 'cherries']

describe('sortableListPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let sortable: typeof import('../../src/sortable-list')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    sortable = await import('../../src/sortable-list')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}) =>
    k.kernel.createInstance(sortable.sortableListPrimitive, {
      host: k.testHost.host(),
      options,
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
  /** A Root whose List holds an Item per fruit, each with a Handle and a next MoveButton. */
  const list = (options: Record<string, unknown> = {}) => {
    const instance = create({ defaultValue: FRUITS, ...options })
    const root = render(instance, 'root', 'div').element
    const ol = render(instance, 'list', 'ol', {}, root).element
    const rows = FRUITS.map((fruit) => {
      const item = render(instance, 'item', 'li', { key: `i-${fruit}`, value: fruit }, ol).element
      const inItem = { item: fruit, inItem: true, itemDisabled: false }
      const handle = render(instance, 'handle', 'button', { key: `h-${fruit}`, ...inItem }, item)
      const next = render(
        instance,
        'moveButton',
        'button',
        { key: `m-${fruit}`, to: 'next', ...inItem },
        item,
      )
      return { item, handle: handle.element, next: next.element }
    })
    const instructions = render(instance, 'instructions', 'span', {}, root).element
    const status = render(instance, 'status', 'div', {}, root).element
    const api = instance.api as unknown as { afterRender(): void }
    api.afterRender()
    return { instance, root, ol, rows, instructions, status, api }
  }

  it('renders the list, the items with their places and the named Handles', async () => {
    const { root, ol, rows, instructions, status } = list()
    await flush()
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(ol.getAttribute('role')).toBe('list')
    expect(rows.map((row) => row.item.getAttribute('data-index'))).toEqual(['0', '1', '2'])
    expect(rows[0].handle.getAttribute('aria-label')).toBe('Reorder apples')
    expect(rows[0].handle.getAttribute('aria-pressed')).toBe('false')
    expect(rows[0].handle.getAttribute('aria-describedby')).toBe(instructions.id)
    expect(instructions.hasAttribute('hidden')).toBe(true)
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(rows[2].next.getAttribute('aria-disabled')).toBe('true')
    expect(rows[2].next.hasAttribute('data-disabled')).toBe(true)
    expect(rows[0].next.hasAttribute('aria-disabled')).toBe(false)
  })

  it('moves an item one place from its MoveButton and reports the move', async () => {
    const onValueChange = vi.fn()
    const { instance, rows, api } = list({ onValueChange })
    await flush()
    rows[0].next.click()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual(['bananas', 'apples', 'cherries'])
    expect(onValueChange.mock.calls[0][1]).toMatchObject({
      reason: 'trigger-press',
      item: 'apples',
      from: 0,
      to: 1,
    })
    api.afterRender()
    expect((instance.state as unknown as { value: unknown[] }).value).toEqual([
      'bananas',
      'apples',
      'cherries',
    ])
    expect(rows[0].item.getAttribute('data-index')).toBe('1')
  })

  it('grabs an item with Space and marks it grabbed, then cancels with Escape', async () => {
    const { root, rows } = list()
    await flush()
    rows[1].handle.focus()
    rows[1].handle.dispatchEvent(
      new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }),
    )
    await flush()
    expect(root.hasAttribute('data-sorting')).toBe(true)
    expect(rows[1].handle.getAttribute('aria-pressed')).toBe('true')
    expect(rows[1].item.hasAttribute('data-grabbed')).toBe(true)
    rows[1].handle.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    )
    await flush()
    expect(root.hasAttribute('data-sorting')).toBe(false)
    expect(rows[1].handle.getAttribute('aria-pressed')).toBe('false')
  })

  it('holds the Handles and the MoveButtons while read-only, with the state still enabled', async () => {
    const onValueChange = vi.fn()
    const { rows } = list({ readOnly: true, onValueChange })
    await flush()
    expect(rows[0].handle.getAttribute('aria-disabled')).toBe('true')
    expect(rows[0].handle.hasAttribute('data-disabled')).toBe(false)
    expect(rows[0].next.getAttribute('aria-disabled')).toBe('true')
    expect(rows[0].next.hasAttribute('data-disabled')).toBe(false)
    rows[0].next.click()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('renders no instructions for an empty labels.instructions', async () => {
    const { instructions } = list({ labels: { instructions: '' } })
    await flush()
    expect(instructions.isConnected).toBe(false)
  })
})
