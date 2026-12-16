import { describe, expect, it } from 'vitest'
import { createTreeModelFromItems, getTreeModelRows } from '../src/tree'
import type { TreeRow } from '../src/tree'
import {
  DEFAULT_TREEGRID_LABELS,
  getTreegridAnnouncement,
  getTreegridAriaProps,
  getTreegridKeyMove,
  getTreegridKeyTarget,
  getTreegridLabels,
  getTreegridRowAriaProps,
  getTreegridRowHeaderStyle,
  getTreegridRowState,
  isTreegridRowSelected,
} from '../src/treegrid'

const CHILDREN: Record<string, string[] | null | undefined> = {
  src: ['app', 'lib'],
  lib: ['util'],
  docs: null,
}

function rowsOf(expanded: string[], disabled: string[] = []) {
  const model = createTreeModelFromItems(['src', 'docs', 'readme'], {
    getItemChildren: (item: string) => CHILDREN[item],
    isItemDisabled: (item: string) => disabled.includes(item),
  })
  return getTreeModelRows(model, (node) => expanded.includes(node.value))
}

/** The grid's rows: a header row, the visible tree rows, a footer row. */
const gridOf = (rows: TreeRow[]) => [null, ...rows, null]

const NONE = { shiftKey: false, ctrlKey: false, metaKey: false, altKey: false }

describe('getTreegridKeyMove', () => {
  it("gives Data Table's moves", () => {
    const move = (key: string, direction: 'ltr' | 'rtl' = 'ltr') =>
      getTreegridKeyMove({ key, modifiers: NONE, direction })
    expect(move('ArrowRight')).toBe('next')
    expect(move('ArrowLeft')).toBe('previous')
    expect(move('ArrowRight', 'rtl')).toBe('previous')
    expect(move('ArrowDown')).toBe('down')
    expect(move('PageDown')).toBe('pageDown')
    expect(move('Home')).toBe('rowStart')
    expect(
      getTreegridKeyMove({ key: 'End', modifiers: { ...NONE, ctrlKey: true }, direction: 'ltr' }),
    ).toBe('last')
  })

  it('gives * from the main keys and the numpad, and nothing with Ctrl', () => {
    expect(getTreegridKeyMove({ key: '*', modifiers: NONE, direction: 'ltr' })).toBe(
      'expandSiblings',
    )
    expect(
      getTreegridKeyMove({ key: '*', code: 'NumpadMultiply', modifiers: NONE, direction: 'ltr' }),
    ).toBe('expandSiblings')
    expect(
      getTreegridKeyMove({ key: '*', modifiers: { ...NONE, ctrlKey: true }, direction: 'ltr' }),
    ).toBe(null)
  })
})

const target = (
  move: Parameters<typeof getTreegridKeyTarget>[0]['move'],
  row: number,
  column: number | null,
  rows = gridOf(rowsOf(['src'])),
) => getTreegridKeyTarget({ move, focus: { row, column }, rows, columnCount: 3 })

describe('getTreegridKeyTarget', () => {
  // Grid rows: 0 header, 1 src, 2 app, 3 lib, 4 docs, 5 readme, 6 footer.

  it('Right on a collapsed parent expands it, on an expanded one or a leaf goes to the first cell', () => {
    expect(target('next', 3, null)).toMatchObject({ type: 'expand', row: { value: 'lib' } })
    expect(target('next', 1, null)).toEqual({ type: 'focus', row: 1, column: 0 })
    expect(target('next', 2, null)).toEqual({ type: 'focus', row: 2, column: 0 })
    expect(target('next', 4, null)).toMatchObject({ type: 'expand', row: { value: 'docs' } })
  })

  it('Right on a disabled collapsed parent goes to the first cell', () => {
    const rows = gridOf(rowsOf([], ['src']))
    expect(target('next', 1, null, rows)).toEqual({ type: 'focus', row: 1, column: 0 })
  })

  it('Left collapses an expanded row, goes to the parent row, and does nothing at the top level', () => {
    expect(target('previous', 1, null)).toMatchObject({ type: 'collapse', row: { value: 'src' } })
    expect(target('previous', 3, null)).toEqual({ type: 'focus', row: 1, column: null })
    expect(target('previous', 5, null)).toBe(null)
  })

  it('Up, Down, Home and End move over the body rows only, with no wrap', () => {
    expect(target('down', 1, null)).toEqual({ type: 'focus', row: 2, column: null })
    expect(target('up', 1, null)).toBe(null)
    expect(target('down', 5, null)).toBe(null)
    expect(target('rowEnd', 1, null)).toEqual({ type: 'focus', row: 5, column: null })
    expect(target('first', 4, null)).toEqual({ type: 'focus', row: 1, column: null })
    expect(target('pageDown', 1, null)).toEqual({ type: 'focus', row: 5, column: null })
  })

  it('moves a cell along its row, from the first cell to the row, and stops at the end', () => {
    expect(target('next', 2, 0)).toEqual({ type: 'focus', row: 2, column: 1 })
    expect(target('next', 2, 2)).toBe(null)
    expect(target('previous', 2, 1)).toEqual({ type: 'focus', row: 2, column: 0 })
    expect(target('previous', 2, 0)).toEqual({ type: 'focus', row: 2, column: null })
  })

  it('keeps the column over every row, the header and footer included', () => {
    expect(target('down', 1, 2)).toEqual({ type: 'focus', row: 2, column: 2 })
    expect(target('up', 1, 2)).toEqual({ type: 'focus', row: 0, column: 2 })
    expect(target('rowStart', 3, 2)).toEqual({ type: 'focus', row: 3, column: 0 })
    expect(target('rowEnd', 3, 0)).toEqual({ type: 'focus', row: 3, column: 2 })
    expect(target('first', 3, 1)).toEqual({ type: 'focus', row: 0, column: 1 })
    expect(target('last', 3, 1)).toEqual({ type: 'focus', row: 6, column: 1 })
  })

  it('Left from the first cell of a header row does nothing', () => {
    expect(target('previous', 0, 0)).toBe(null)
  })

  it('* expands the siblings of the row of the focus', () => {
    expect(target('expandSiblings', 3, 1)).toMatchObject({
      type: 'expandSiblings',
      row: { value: 'lib' },
    })
    expect(target('expandSiblings', 0, 1)).toBe(null)
  })
})

describe('ARIA', () => {
  it('writes the treegrid role, multiselectable, disabled and the counts', () => {
    expect(
      getTreegridAriaProps({ multiple: true, disabled: false, rowCount: 7, columnCount: 3 }),
    ).toEqual({
      role: 'treegrid',
      'aria-multiselectable': true,
      'aria-disabled': undefined,
      'aria-rowcount': 7,
      'aria-colcount': 3,
    })
  })

  it('writes level, position, size and expanded on a body row, nothing of the tree on others', () => {
    const [src, , lib] = rowsOf(['src'])
    const props = getTreegridRowAriaProps({
      row: lib,
      selectable: true,
      selected: false,
      disabled: false,
      busy: true,
      rowIndex: 4,
    })
    expect(props).toMatchObject({
      role: 'row',
      'aria-level': 2,
      'aria-posinset': 2,
      'aria-setsize': 2,
      'aria-expanded': false,
      'aria-selected': false,
      'aria-busy': true,
      'aria-rowindex': 4,
    })
    expect(
      getTreegridRowAriaProps({
        row: src,
        selectable: false,
        selected: false,
        disabled: false,
        busy: false,
        rowIndex: undefined,
      })['aria-selected'],
    ).toBe(undefined)
    const header = getTreegridRowAriaProps({
      row: null,
      selectable: true,
      selected: false,
      disabled: false,
      busy: false,
      rowIndex: 1,
    })
    expect(header['aria-level']).toBe(undefined)
    expect(header['aria-selected']).toBe(undefined)
    expect(header['aria-expanded']).toBe(undefined)
  })

  it('writes aria-expanded on a parent whose children are not loaded, never on a leaf', () => {
    const rows = rowsOf([])
    const aria = (index: number) =>
      getTreegridRowAriaProps({
        row: rows[index],
        selectable: false,
        selected: false,
        disabled: false,
        busy: false,
        rowIndex: undefined,
      })['aria-expanded']
    expect(aria(1)).toBe(false)
    expect(aria(2)).toBe(undefined)
  })

  it('selects a row under cascade only when it is fully checked', () => {
    expect(isTreegridRowSelected({ cascade: true, selected: true, checked: 'mixed' })).toBe(false)
    expect(isTreegridRowSelected({ cascade: true, selected: false, checked: 'checked' })).toBe(true)
    expect(isTreegridRowSelected({ cascade: false, selected: true, checked: 'unchecked' })).toBe(
      true,
    )
  })

  it('gives the state of a row and the style of its row header', () => {
    const [src] = rowsOf(['src'])
    expect(
      getTreegridRowState({
        row: src,
        selected: false,
        disabled: false,
        highlighted: true,
        loading: false,
        loadError: false,
      }),
    ).toMatchObject({ expanded: true, leaf: false, level: 1, highlighted: true })
    expect(getTreegridRowHeaderStyle(3)).toEqual({ '--treegrid-row-level': '3' })
  })
})

describe('labels', () => {
  it("joins Tree's load texts and Data Table's selection and sort texts", () => {
    expect(DEFAULT_TREEGRID_LABELS.loading).toBe('Loading {name}')
    expect(DEFAULT_TREEGRID_LABELS.selectRow).toBe('Select')
    const labels = getTreegridLabels({ empty: '{name} has no files' })
    expect(getTreegridAnnouncement({ type: 'empty', name: 'docs' }, labels)).toBe(
      'docs has no files',
    )
    expect(getTreegridAnnouncement({ type: 'loaded', name: 'docs', count: 2 }, labels)).toBe(
      'docs loaded, 2 items',
    )
    expect(
      getTreegridAnnouncement({ type: 'sorted', column: 'Name', direction: 'ascending' }, labels),
    ).toContain('Name')
  })
})
