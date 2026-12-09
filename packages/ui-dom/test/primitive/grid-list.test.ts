// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const FILES = ['a', 'b', 'c']

describe('gridListPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let grid: typeof import('../../src/grid-list')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    grid = await import('../../src/grid-list')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}) =>
    k.kernel.createInstance(grid.gridListPrimitive, { host: k.testHost.host(), options })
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
  /** A Root with a row per file, each with its content and text, then the Empty part. */
  const list = (files: string[], options: Record<string, unknown> = {}) => {
    const instance = create(options)
    const root = render(instance, 'root', 'div', { 'aria-label': 'Files' }).element
    const rows = files.map((file) => {
      const item = render(instance, 'item', 'div', { key: `i-${file}`, value: file }, root).element
      const row = { key: `i-${file}`, value: file, disabled: false, selectable: true }
      const content = render(instance, 'itemContent', 'div', { key: `c-${file}`, row }, item)
      const text = render(instance, 'itemText', 'span', { key: `t-${file}`, row }, content.element)
      text.element.textContent = file
      return { item, content: content.element, text: text.element }
    })
    const empty = render(instance, 'empty', 'div', {}, root)
    const status = render(instance, 'status', 'div').element
    return { instance, root, rows, empty, status }
  }

  it('renders the grid, its rows and cells, with the first row as the tab stop', async () => {
    const { root, rows, empty, status } = list(FILES)
    await flush()
    expect(root.getAttribute('role')).toBe('grid')
    expect(root.getAttribute('data-layout')).toBe('list')
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(rows.map((row) => row.item.getAttribute('role'))).toEqual(['row', 'row', 'row'])
    expect(rows[0].content.getAttribute('role')).toBe('gridcell')
    expect(rows.map((row) => row.item.getAttribute('tabindex'))).toEqual(['0', '-1', '-1'])
    expect(rows[0].item.getAttribute('aria-labelledby')).toBe(rows[0].text.id)
    expect(empty.element.isConnected).toBe(false)
    expect(status.getAttribute('aria-live')).toBe('polite')
  })

  it('selects a row on a press in a selectable list', async () => {
    const onValueChange = vi.fn()
    const { rows } = list(FILES, { selectable: true, onValueChange })
    await flush()
    expect(rows[1].item.getAttribute('aria-selected')).toBe('false')
    rows[1].item.click()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('b')
    await flush()
    expect(rows[1].item.getAttribute('aria-selected')).toBe('true')
    expect(rows[1].item.hasAttribute('data-selected')).toBe(true)
  })

  it('moves focus to the next row with ArrowDown', async () => {
    const { rows } = list(FILES)
    await flush()
    rows[0].item.focus()
    rows[0].item.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
    )
    expect(document.activeElement).toBe(rows[1].item)
  })

  it('shows Empty once the Root is bound with no rows', async () => {
    const { root, empty } = list([])
    await flush()
    expect(root.hasAttribute('data-empty')).toBe(true)
    expect(empty.element.isConnected).toBe(true)
  })
})
