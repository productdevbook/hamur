// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const CHILDREN: Record<string, string[] | null | undefined> = { src: ['app', 'lib'], docs: null }
const ITEMS = ['src', 'docs', 'readme']

const key = (target: HTMLElement, init: KeyboardEventInit) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }))

describe('treegridPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let tg: typeof import('../../src/treegrid-primitive')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    tg = await import('../../src/treegrid-primitive')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const render = (
    instance: any,
    slot: string,
    tag: string,
    props: Record<string, unknown> = {},
    parent?: Element,
  ) => {
    const part = mount(instance, slot, { tag, props, container: () => parent })
    unmounts.push(part.unmount)
    return part.element
  }

  /** A Root with a Header row and one body Row per visible row, each a RowHeader and a Cell. */
  function treegrid(options: Record<string, unknown> = {}) {
    const instance = k.kernel.createInstance(tg.treegridPrimitive, {
      host: k.testHost.host(),
      options: {
        items: ITEMS,
        getItemChildren: (item: string) => CHILDREN[item],
        'aria-label': 'Files',
        ...options,
      },
    })
    const root = render(instance, 'root', 'table', { 'aria-label': 'Files' })
    const thead = render(instance, 'header', 'thead', { key: 'head' }, root)
    const headRow = render(instance, 'row', 'tr', { key: 'head-row', section: 'header' }, thead)
    const headPart = { key: 'head-row', section: 'header' }
    render(instance, 'columnHeader', 'th', { key: 'h-name', row: headPart }, headRow)
    render(instance, 'columnHeader', 'th', { key: 'h-size', row: headPart }, headRow)
    const tbody = render(instance, 'body', 'tbody', { key: 'body' }, root)
    const rows: Record<string, HTMLElement> = {}
    const cells: Record<string, HTMLElement> = {}
    const visible = tg.getTreegridRows(instance.state as any, instance.options as any)
    for (const row of visible) {
      const value = row.value as string
      rows[value] = render(instance, 'row', 'tr', { key: value, section: 'body', row }, tbody)
      const part = { key: value, section: 'body', row }
      cells[`${value}-name`] = render(
        instance,
        'rowHeader',
        'th',
        { key: `n-${value}`, row: part },
        rows[value],
      )
      cells[`${value}-name`].textContent = value
      cells[`${value}-size`] = render(
        instance,
        'cell',
        'td',
        { key: `s-${value}`, row: part },
        rows[value],
      )
      cells[`${value}-size`].textContent = '1 KB'
    }
    render(instance, 'status', 'div', {}, document.body)
    return { instance, root, rows, cells, headRow }
  }

  it('renders the treegrid role and the tree attributes of the body rows from the options', () => {
    const { root, rows, headRow } = treegrid({ defaultExpanded: ['src'] })
    expect(root.getAttribute('role')).toBe('treegrid')
    expect(rows.src.getAttribute('aria-level')).toBe('1')
    expect(rows.src.getAttribute('aria-expanded')).toBe('true')
    expect(rows.app.getAttribute('aria-level')).toBe('2')
    expect(rows.app.getAttribute('aria-setsize')).toBe('2')
    expect(rows.docs.getAttribute('aria-expanded')).toBe('false')
    expect(rows.readme.hasAttribute('aria-expanded')).toBe(false)
    expect(headRow.hasAttribute('aria-level')).toBe(false)
  })

  it('puts the tab stop on the first row and moves it with the arrows', () => {
    const { rows } = treegrid()
    expect(rows.src.getAttribute('tabindex')).toBe('0')
    expect(rows.docs.getAttribute('tabindex')).toBe('-1')
    rows.src.focus()
    key(rows.src, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(rows.docs)
  })

  it('reports an expansion on Right with its item and the keyboard reason', () => {
    const onExpandedChange = vi.fn()
    const { rows } = treegrid({ onExpandedChange })
    rows.src.focus()
    key(rows.src, { key: 'ArrowRight' })
    expect(onExpandedChange).toHaveBeenCalledTimes(1)
    expect(onExpandedChange.mock.calls[0][0]).toEqual(['src'])
    expect(onExpandedChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(onExpandedChange.mock.calls[0][1].item).toBe('src')
  })

  it('moves from a leaf row into its first cell and back', () => {
    const { rows, cells } = treegrid()
    rows.readme.focus()
    key(rows.readme, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(cells['readme-name'])
    key(cells['readme-name'], { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(rows.readme)
  })

  it('selects with Space and writes aria-selected', () => {
    const onValueChange = vi.fn()
    const { rows } = treegrid({ selectable: true, onValueChange })
    rows.docs.focus()
    key(rows.docs, { key: ' ' })
    expect(onValueChange.mock.calls[0][0]).toBe('docs')
    expect(rows.docs.getAttribute('aria-selected')).toBe('true')
    expect(rows.src.getAttribute('aria-selected')).toBe('false')
  })

  it('sets the row level variable on the row header', () => {
    const { cells } = treegrid({ defaultExpanded: ['src'] })
    expect(cells['app-name'].getAttribute('style')).toContain('--treegrid-row-level: 2')
  })
})
