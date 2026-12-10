import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TREE_LABELS,
  createTreeModel,
  createTreeModelFromItems,
  filterTreeItems,
  formatTreeLabel,
  getTreeAnnouncement,
  getTreeBranchValues,
  getTreeCascadeChanges,
  getTreeCheckedState,
  getTreeDropPosition,
  getTreeItemAriaProps,
  getTreeKeyMove,
  getTreeKeyTarget,
  getTreeKeyboardDrop,
  getTreeLabels,
  getTreeModelRows,
  getTreeMoveValidity,
  getTreeRemovalTarget,
  getTreeRows,
  getTreeSiblingsToExpand,
  getTreeTabStop,
  getTreeUnloadedChecked,
  isTreeExpandSiblingsKey,
  isTreeFilled,
  isTreeItemSelected,
  normalizeTreeCascadeValue,
  projectTreeCascadeValue,
  toggleTreeChecked,
  toggleTreeCheckedAll,
} from '../src/tree'
import type { TreeCascadeValue } from '../src/tree'

interface Node {
  id: string
  disabled?: boolean
  children?: Node[] | null
}

// docs (guide (intro, setup), api (locked: disabled)), reports (unloaded), readme
const DATA: Node[] = [
  {
    id: 'docs',
    children: [
      { id: 'guide', children: [{ id: 'intro' }, { id: 'setup' }] },
      { id: 'api', children: [{ id: 'get' }, { id: 'locked', disabled: true }] },
    ],
  },
  { id: 'reports', children: null },
  { id: 'empty', children: [] },
  { id: 'readme' },
]

const getItemChildren = (item: Node) => item.children
const isItemDisabled = (item: Node) => Boolean(item.disabled)

function model() {
  return createTreeModelFromItems(DATA, { getItemChildren, isItemDisabled })
}

function byId(id: string) {
  return model().nodes.find((node) => node.value.id === id)!.value
}

function ids(values: readonly unknown[]) {
  return values.map((value) => (value as Node).id)
}

describe('createTreeModelFromItems', () => {
  it('declares level, position and size from the data', () => {
    const { nodes } = model()
    const get = (id: string) => nodes.find((node) => node.value.id === id)!
    expect(get('docs')).toMatchObject({ level: 1, posinset: 1, setsize: 4 })
    expect(get('api')).toMatchObject({ level: 2, posinset: 2, setsize: 2 })
    expect(get('setup')).toMatchObject({ level: 3, posinset: 2, setsize: 2 })
    expect(get('readme')).toMatchObject({ level: 1, posinset: 4, setsize: 4 })
  })

  it('keeps unknown children apart from a leaf and an empty parent', () => {
    const { nodes } = model()
    const get = (id: string) => nodes.find((node) => node.value.id === id)!
    expect(get('reports').children).toBeNull()
    expect(get('empty').children).toEqual([])
    expect(get('readme').children).toBeUndefined()
  })

  it('disables the descendants of a disabled item', () => {
    const tree = createTreeModelFromItems([{ id: 'a', disabled: true, children: [{ id: 'b' }] }], {
      getItemChildren,
      isItemDisabled,
    })
    expect(tree.nodes.map((node) => node.disabled)).toEqual([true, true])
  })
})

describe('createTreeModel', () => {
  it('builds the parents from the registered entries in document order', () => {
    const tree = createTreeModel([
      { value: 'a', parent: null, branch: true },
      { value: 'a1', parent: 'a' },
      { value: 'a2', parent: 'a', disabled: true },
      { value: 'b', parent: null, branch: true },
      { value: 'c', parent: null, branch: true, empty: true },
      { value: 'd', parent: null },
    ])
    expect(tree.find('a')!.children!.map((node) => node.value)).toEqual(['a1', 'a2'])
    expect(tree.find('a2')).toMatchObject({ level: 2, posinset: 2, setsize: 2, disabled: true })
    expect(tree.find('b')!.children).toBeNull()
    expect(tree.find('c')!.children).toEqual([])
    expect(tree.find('d')!.children).toBeUndefined()
    expect(tree.find('d')).toMatchObject({ posinset: 4, setsize: 4 })
  })
})

describe('getTreeRows', () => {
  it.each([
    { name: 'all collapsed', expanded: [], rows: ['docs', 'reports', 'empty', 'readme'] },
    {
      name: 'one level open',
      expanded: ['docs'],
      rows: ['docs', 'guide', 'api', 'reports', 'empty', 'readme'],
    },
    {
      name: 'a child open under a closed parent',
      expanded: ['guide'],
      rows: ['docs', 'reports', 'empty', 'readme'],
    },
    {
      name: 'nested open',
      expanded: ['docs', 'guide'],
      rows: ['docs', 'guide', 'intro', 'setup', 'api', 'reports', 'empty', 'readme'],
    },
  ])('lists the visible rows: $name', ({ expanded, rows }) => {
    const result = getTreeRows(DATA, {
      expanded: expanded.map(byId),
      getItemChildren,
    })
    expect(result.map((row) => row.item.id)).toEqual(rows)
  })

  it('reports level, position, size, parent and loaded state per row', () => {
    const rows = getTreeRows(DATA, { expanded: [byId('docs'), byId('reports')], getItemChildren })
    const guide = rows.find((row) => row.item.id === 'guide')!
    expect(guide).toMatchObject({ level: 2, posinset: 1, setsize: 2, expandable: true })
    expect(guide.parent.id).toBe('docs')
    const reports = rows.find((row) => row.item.id === 'reports')!
    expect(reports).toMatchObject({ expandable: true, expanded: true, loaded: false })
    expect(rows.find((row) => row.item.id === 'readme')).toMatchObject({ expandable: false })
  })

  it('shows the matches of a filter with their ancestors open, positions among the shown', () => {
    const rows = getTreeRows(DATA, {
      expanded: [],
      getItemChildren,
      filter: (item) => item.id === 'setup',
    })
    expect(rows.map((row) => row.item.id)).toEqual(['docs', 'guide', 'setup'])
    expect(rows[1]).toMatchObject({ posinset: 1, setsize: 1, expanded: true })
  })

  it('lists every parent with getTreeBranchValues', () => {
    expect(ids(getTreeBranchValues(DATA, getItemChildren))).toEqual([
      'docs',
      'guide',
      'api',
      'reports',
      'empty',
    ])
  })
})

describe('getTreeTabStop', () => {
  const tree = model()
  const rowsFor = (expanded: string[]) => {
    const open = new Set(expanded)
    return getTreeModelRows(tree, (node) => open.has(node.value.id))
  }
  const find = (id: string) => tree.nodes.find((node) => node.value.id === id)!.value
  const stop = (options: {
    expanded?: string[]
    focused?: string
    active?: string
    selected?: string[]
  }) =>
    getTreeTabStop({
      model: tree,
      rows: rowsFor(options.expanded ?? []),
      focused: options.focused ? find(options.focused) : undefined,
      active: options.active ? find(options.active) : undefined,
      selected: (options.selected ?? []).map(find),
    })?.value.id

  it.each([
    { name: 'the first item without a selection', options: {}, expected: 'docs' },
    { name: 'the selected visible item', options: { selected: ['readme'] }, expected: 'readme' },
    {
      name: 'the nearest visible ancestor of a hidden selection',
      options: { selected: ['setup'] },
      expected: 'docs',
    },
    {
      name: 'the first selected item in tree order',
      options: { expanded: ['docs'], selected: ['readme', 'api'] },
      expected: 'api',
    },
    {
      name: 'the active item before the selection',
      options: { expanded: ['docs'], selected: ['readme'], active: 'api' },
      expected: 'api',
    },
    {
      name: 'the last focused item',
      options: { selected: ['readme'], focused: 'reports' },
      expected: 'reports',
    },
    {
      name: 'the collapsed ancestor of the focused item',
      options: { expanded: [], focused: 'setup' },
      expected: 'docs',
    },
  ])('picks $name', ({ options, expected }) => {
    expect(stop(options)).toBe(expected)
  })

  it('skips disabled items for the first entry', () => {
    const disabledFirst = createTreeModel([
      { value: 'a', parent: null, disabled: true },
      { value: 'b', parent: null },
    ])
    expect(
      getTreeTabStop({
        model: disabledFirst,
        rows: getTreeModelRows(disabledFirst, () => false),
        selected: [],
      })?.value,
    ).toBe('b')
  })

  it('moves to the next sibling, then the previous one, then the parent on removal', () => {
    const before = createTreeModel([
      { value: 'p', parent: null, branch: true },
      { value: 'a', parent: 'p' },
      { value: 'b', parent: 'p' },
      { value: 'c', parent: 'p' },
    ])
    const without = (...values: string[]) =>
      createTreeModel(
        [
          { value: 'p', parent: null, branch: true },
          { value: 'a', parent: 'p' },
          { value: 'b', parent: 'p' },
          { value: 'c', parent: 'p' },
        ].filter((entry) => !values.includes(entry.value)),
      )
    expect(getTreeRemovalTarget(before.find('b')!, before, without('b'))?.value).toBe('c')
    expect(getTreeRemovalTarget(before.find('c')!, before, without('c'))?.value).toBe('b')
    expect(getTreeRemovalTarget(before.find('b')!, before, without('a', 'b', 'c'))?.value).toBe('p')
  })

  it('finds the next root when a root item is removed', () => {
    const before = createTreeModel([
      { value: 'a', parent: null },
      { value: 'b', parent: null },
      { value: 'c', parent: null },
    ])
    const after = createTreeModel([
      { value: 'a', parent: null },
      { value: 'c', parent: null },
    ])
    expect(getTreeRemovalTarget(before.find('b')!, before, after)?.value).toBe('c')
  })
})

describe('keys', () => {
  it.each([
    { key: 'ArrowDown', orientation: 'vertical', direction: 'ltr', move: 'next' },
    { key: 'ArrowRight', orientation: 'vertical', direction: 'ltr', move: 'in' },
    { key: 'ArrowRight', orientation: 'vertical', direction: 'rtl', move: 'out' },
    { key: 'ArrowLeft', orientation: 'vertical', direction: 'rtl', move: 'in' },
    { key: 'ArrowRight', orientation: 'horizontal', direction: 'ltr', move: 'next' },
    { key: 'ArrowDown', orientation: 'horizontal', direction: 'ltr', move: 'in' },
    { key: 'ArrowUp', orientation: 'horizontal', direction: 'ltr', move: 'out' },
    { key: 'ArrowLeft', orientation: 'horizontal', direction: 'rtl', move: 'next' },
    { key: 'Home', orientation: 'vertical', direction: 'ltr', move: 'first' },
    { key: 'PageDown', orientation: 'vertical', direction: 'ltr', move: 'pageDown' },
    { key: 'a', orientation: 'vertical', direction: 'ltr', move: null },
  ] as const)(
    'maps $key in $orientation $direction to $move',
    ({ key, orientation, direction, move }) => {
      expect(getTreeKeyMove(key, orientation, direction)).toBe(move)
    },
  )

  const tree = createTreeModel([
    { value: 'a', parent: null, branch: true },
    { value: 'a1', parent: 'a' },
    { value: 'b', parent: null, branch: true },
    { value: 'c', parent: null, branch: true, disabled: true },
    { value: 'd', parent: null },
  ])
  const rows = (open: string[]) => getTreeModelRows(tree, (node) => open.includes(node.value))
  const target = (
    open: string[],
    from: string,
    move: 'in' | 'out' | 'next' | 'last',
    loop = false,
  ) => {
    const list = rows(open)
    const action = getTreeKeyTarget({
      move,
      rows: list,
      from: list.findIndex((row) => row.value === from),
      loop,
    })
    if (!action) {
      return null
    }
    return action.type === 'focus'
      ? `focus ${list[action.index].value}`
      : `${action.type} ${action.node.value}`
  }

  it.each([
    {
      name: 'Right on a closed parent expands it',
      open: [],
      from: 'a',
      move: 'in',
      expected: 'expand a',
    },
    {
      name: 'Right on an open parent focuses its first child',
      open: ['a'],
      from: 'a',
      move: 'in',
      expected: 'focus a1',
    },
    { name: 'Right on a leaf does nothing', open: [], from: 'd', move: 'in', expected: null },
    {
      name: 'Right on a closed parent with unknown children expands it',
      open: [],
      from: 'b',
      move: 'in',
      expected: 'expand b',
    },
    {
      name: 'Right on a disabled parent does nothing',
      open: [],
      from: 'c',
      move: 'in',
      expected: null,
    },
    {
      name: 'Left on an open parent collapses it',
      open: ['a'],
      from: 'a',
      move: 'out',
      expected: 'collapse a',
    },
    {
      name: 'Left on a child focuses its parent',
      open: ['a'],
      from: 'a1',
      move: 'out',
      expected: 'focus a',
    },
    {
      name: 'Left on a closed root does nothing',
      open: [],
      from: 'a',
      move: 'out',
      expected: null,
    },
    {
      name: 'Down on the last item does nothing',
      open: [],
      from: 'd',
      move: 'next',
      expected: null,
    },
    {
      name: 'Down moves onto a disabled item',
      open: [],
      from: 'b',
      move: 'next',
      expected: 'focus c',
    },
    {
      name: 'End goes to the last visible item',
      open: [],
      from: 'a',
      move: 'last',
      expected: 'focus d',
    },
  ] as const)('$name', ({ open, from, move, expected }) => {
    expect(target([...open], from, move)).toBe(expected)
  })

  it('wraps Down at the end with loop', () => {
    expect(target([], 'd', 'next', true)).toBe('focus a')
  })

  it('expands the closed enabled siblings with *', () => {
    const siblings = getTreeSiblingsToExpand(tree, tree.find('d')!, (node) => node.value === 'b')
    expect(siblings.map((node) => node.value)).toEqual(['a'])
  })

  it.each([
    { name: 'the main key', event: { key: '*' }, expected: true },
    { name: 'the numpad key', event: { key: 'Multiply', code: 'NumpadMultiply' }, expected: true },
    { name: 'another key', event: { key: '8', code: 'Digit8' }, expected: false },
  ])('reads * from $name', ({ event, expected }) => {
    expect(isTreeExpandSiblingsKey(event)).toBe(expected)
  })
})

describe('cascade', () => {
  const tree = model()
  const state = (value: unknown[], id: string) => getTreeCheckedState(tree, value, byId(id))

  it('derives a parent from its children: checked, mixed, unchecked', () => {
    expect(state([byId('intro')], 'guide')).toBe('mixed')
    expect(state([byId('intro')], 'docs')).toBe('mixed')
    expect(state([byId('intro'), byId('setup')], 'guide')).toBe('checked')
    expect(state([], 'guide')).toBe('unchecked')
  })

  it('does not count a disabled unchecked descendant', () => {
    expect(state([byId('get')], 'api')).toBe('checked')
  })

  it('keeps the own state of a parent whose children are not loaded', () => {
    expect(state([byId('reports')], 'reports')).toBe('checked')
    expect(state([], 'reports')).toBe('unchecked')
  })

  it.each([
    {
      name: 'checks an unchecked item and its enabled descendants',
      from: [],
      item: 'docs',
      expected: ['docs', 'guide', 'intro', 'setup', 'api', 'get'],
    },
    {
      name: 'checks a mixed parent fully, leaving the disabled one',
      from: ['intro'],
      item: 'docs',
      expected: ['docs', 'guide', 'intro', 'setup', 'api', 'get'],
    },
    { name: 'unchecks a checked parent', from: ['docs'], item: 'docs', expected: [] },
    {
      name: 'recomputes the ancestors of a checked child',
      from: [],
      item: 'setup',
      expected: ['setup'],
    },
  ])('$name', ({ from, item, expected }) => {
    expect(
      ids(
        toggleTreeChecked({
          model: tree,
          value: from.map(byId),
          itemValue: byId(item),
          cascadeValue: 'all',
        })!,
      ),
    ).toEqual(expected)
  })

  it('leaves a checked disabled item checked when its parent is unchecked', () => {
    const value = [byId('get'), byId('locked')]
    expect(state(value, 'api')).toBe('checked')
    expect(
      ids(toggleTreeChecked({ model: tree, value, itemValue: byId('api'), cascadeValue: 'all' })!),
    ).toEqual(['locked'])
  })

  it('does not toggle a disabled item', () => {
    expect(
      toggleTreeChecked({ model: tree, value: [], itemValue: byId('locked'), cascadeValue: 'all' }),
    ).toBe(undefined)
  })

  it.each([
    { cascadeValue: 'all', expected: ['guide', 'intro', 'setup'] },
    { cascadeValue: 'parents', expected: ['guide'] },
    { cascadeValue: 'leaves', expected: ['intro', 'setup'] },
  ] as const)('projects the value as $cascadeValue', ({ cascadeValue, expected }) => {
    const set = normalizeTreeCascadeValue(tree, [byId('intro'), byId('setup')])
    expect(ids(projectTreeCascadeValue(tree, set, cascadeValue))).toEqual(expected)
  })

  it.each(['all', 'parents', 'leaves'] as TreeCascadeValue[])('round-trips the %s form', (form) => {
    const value = toggleTreeChecked({
      model: tree,
      value: [],
      itemValue: byId('docs'),
      cascadeValue: form,
    })!
    const set = normalizeTreeCascadeValue(tree, value)
    for (const other of ['all', 'parents', 'leaves'] as TreeCascadeValue[]) {
      const projected = projectTreeCascadeValue(tree, set, other)
      expect(
        projectTreeCascadeValue(tree, normalizeTreeCascadeValue(tree, projected), form),
      ).toEqual(value)
    }
  })

  it("reports 'parents' as only the topmost checked items", () => {
    const value = toggleTreeChecked({
      model: tree,
      value: [],
      itemValue: byId('docs'),
      cascadeValue: 'parents',
    })!
    expect(ids(value)).toEqual(['docs'])
  })

  it('lets loaded children inherit the stored state of their parent', () => {
    const before = createTreeModel([{ value: 'p', parent: null, branch: true }])
    const value = toggleTreeChecked({
      model: before,
      value: [],
      itemValue: 'p',
      cascadeValue: 'all',
    })!
    expect(value).toEqual(['p'])
    const after = createTreeModel([
      { value: 'p', parent: null, branch: true },
      { value: 'x', parent: 'p' },
      { value: 'y', parent: 'p' },
    ])
    expect(getTreeCheckedState(after, value, 'x')).toBe('checked')
    expect(projectTreeCascadeValue(after, normalizeTreeCascadeValue(after, value), 'all')).toEqual([
      'p',
      'x',
      'y',
    ])
  })

  it('keeps values the model does not hold', () => {
    const value = toggleTreeChecked({
      model: tree,
      value: ['gone'],
      itemValue: byId('readme'),
      cascadeValue: 'all',
    })!
    expect(value).toContain('gone')
  })

  it('lists the checked and unchecked values of a change', () => {
    const after = toggleTreeChecked({
      model: tree,
      value: [byId('intro')],
      itemValue: byId('guide'),
      cascadeValue: 'all',
    })!
    const changes = getTreeCascadeChanges(tree, [byId('intro')], after)
    expect(ids(changes.checked)).toEqual(['guide', 'setup'])
    expect(changes.unchecked).toEqual([])
  })

  it('checks every root with select all, then unchecks them', () => {
    const all = toggleTreeCheckedAll({ model: tree, value: [], cascadeValue: 'parents' })
    expect(ids(all)).toEqual(['docs', 'reports', 'empty', 'readme'])
    expect(toggleTreeCheckedAll({ model: tree, value: all, cascadeValue: 'parents' })).toEqual([])
  })

  it("lists the checked parents that must load under 'leaves'", () => {
    const value = toggleTreeChecked({
      model: tree,
      value: [],
      itemValue: byId('reports'),
      cascadeValue: 'leaves',
    })!
    expect(ids(getTreeUnloadedChecked(tree, value).map((node) => node.value))).toEqual(['reports'])
  })
})

describe('selection', () => {
  it('reads selection in single and multiple mode', () => {
    expect(isTreeItemSelected('a', 'a', false)).toBe(true)
    expect(isTreeItemSelected(null, 'a', false)).toBe(false)
    expect(isTreeItemSelected(['a', 'b'], 'b', true)).toBe(true)
    expect(isTreeFilled([], true)).toBe(false)
    expect(isTreeFilled('a', false)).toBe(true)
  })
})

describe('filterTreeItems', () => {
  it('shows matches with their ancestors and marks only the matches', () => {
    const result = filterTreeItems(DATA, {
      getItemChildren,
      filter: (item) => item.id.includes('set'),
    })
    expect(ids(result.matches)).toEqual(['setup'])
    expect(ids(result.shown)).toEqual(['docs', 'guide', 'setup'])
    expect(ids(result.revealed)).toEqual(['docs', 'guide'])
  })

  it('does not look into unloaded branches', () => {
    const result = filterTreeItems(DATA, {
      getItemChildren,
      filter: (item) => item.id === 'reports',
    })
    expect(ids(result.revealed)).toEqual([])
  })
})

describe('moves', () => {
  const tree = model()
  const valid = (items: string[], target: string | null, position: 'before' | 'after' | 'inside') =>
    getTreeMoveValidity({
      model: tree,
      details: { items: items.map(byId), target: target ? byId(target) : null, position },
    })

  it('refuses a target inside the moved subtree, at any depth', () => {
    expect(valid(['docs'], 'guide', 'inside')).toBe(false)
    expect(valid(['docs'], 'setup', 'after')).toBe(false)
    expect(valid(['docs'], 'docs', 'before')).toBe(false)
  })

  it('refuses a disabled target or a disabled moved item', () => {
    expect(valid(['readme'], 'locked', 'after')).toBe(false)
    expect(valid(['locked'], 'readme', 'after')).toBe(false)
  })

  it('accepts a move elsewhere and to the root', () => {
    expect(valid(['readme'], 'guide', 'inside')).toBe(true)
    expect(valid(['setup'], null, 'inside')).toBe(true)
    expect(valid(['setup'], null, 'before')).toBe(false)
  })

  it('asks canMove last', () => {
    expect(
      getTreeMoveValidity({
        model: tree,
        details: { items: [byId('readme')], target: byId('guide'), position: 'inside' },
        canMove: () => false,
      }),
    ).toBe(false)
  })

  it.each([
    { offset: 2, acceptsInside: true, expected: 'before' },
    { offset: 20, acceptsInside: true, expected: 'inside' },
    { offset: 38, acceptsInside: true, expected: 'after' },
    { offset: 15, acceptsInside: false, expected: 'before' },
    { offset: 25, acceptsInside: false, expected: 'after' },
  ] as const)(
    'measures the drop position at $offset of 40 ($expected)',
    ({ offset, acceptsInside, expected }) => {
      expect(getTreeDropPosition({ offset, size: 40, acceptsInside })).toBe(expected)
    },
  )

  it('drops inside a focused parent and after a focused leaf', () => {
    expect(getTreeKeyboardDrop(tree.find(byId('guide'))!).position).toBe('inside')
    expect(getTreeKeyboardDrop(tree.find(byId('readme'))!).position).toBe('after')
  })
})

describe('labels', () => {
  it('replaces placeholders and keeps unknown ones', () => {
    expect(formatTreeLabel('{name} and {other}', { name: 'Docs' })).toBe('Docs and {other}')
  })

  it('overrides only the given texts', () => {
    const labels = getTreeLabels({ empty: '{name} has nothing' })
    expect(labels.empty).toBe('{name} has nothing')
    expect(labels.loading).toBe(DEFAULT_TREE_LABELS.loading)
  })

  it.each([
    { announcement: { type: 'loading', name: 'Reports' }, text: 'Loading Reports' },
    {
      announcement: { type: 'loaded', name: 'Reports', count: 2 },
      text: 'Reports loaded, 2 items',
    },
    { announcement: { type: 'loaded', name: 'Reports', count: 1 }, text: 'Reports loaded, 1 item' },
    { announcement: { type: 'empty', name: 'Reports' }, text: 'Reports is empty' },
    { announcement: { type: 'loadError', name: 'Reports' }, text: 'Reports could not be loaded' },
    { announcement: { type: 'expandedSiblings', count: 3 }, text: '3 items expanded' },
    { announcement: { type: 'selectedAll', count: 4 }, text: '4 items selected' },
    { announcement: { type: 'clearedAll' }, text: 'Selection cleared' },
    { announcement: { type: 'cut', names: ['A', 'B'] }, text: '2 items ready to move' },
    { announcement: { type: 'cut', names: ['Report.pdf'] }, text: 'Report.pdf ready to move' },
    {
      announcement: { type: 'moved', names: ['Report.pdf'], target: 'Archive', position: 'inside' },
      text: 'Report.pdf moved into Archive',
    },
    {
      announcement: { type: 'moved', names: ['A', 'B'], target: 'Archive', position: 'after' },
      text: '2 items moved after Archive',
    },
    { announcement: { type: 'moveCanceled' }, text: 'Move canceled' },
    { announcement: { type: 'expanded', name: 'Docs' }, text: '' },
  ] as const)('announces $text', ({ announcement, text }) => {
    expect(getTreeAnnouncement(announcement as any, DEFAULT_TREE_LABELS, 'en-US')).toBe(text)
  })
})

describe('getTreeItemAriaProps', () => {
  const base = {
    id: 'x',
    level: 2,
    posinset: 1,
    setsize: 3,
    expanded: undefined,
    selectable: true,
    cascade: false,
    selected: false,
    checked: 'unchecked' as const,
    disabled: false,
    busy: false,
    active: false,
    labelledBy: undefined,
  }

  it('declares level, position and size, and no aria-expanded on a leaf', () => {
    const props = getTreeItemAriaProps(base)
    expect(props).toMatchObject({
      role: 'treeitem',
      'aria-level': 2,
      'aria-posinset': 1,
      'aria-setsize': 3,
    })
    expect(props['aria-expanded']).toBeUndefined()
    expect(props['aria-selected']).toBe(false)
    expect(props['aria-checked']).toBeUndefined()
  })

  it('uses aria-checked, never aria-selected, with cascade', () => {
    const props = getTreeItemAriaProps({ ...base, cascade: true, checked: 'mixed' })
    expect(props['aria-checked']).toBe('mixed')
    expect(props['aria-selected']).toBeUndefined()
  })

  it('declares neither on an item that is not selectable', () => {
    const props = getTreeItemAriaProps({ ...base, selectable: false })
    expect(props['aria-selected']).toBeUndefined()
    expect(props['aria-checked']).toBeUndefined()
  })
})
