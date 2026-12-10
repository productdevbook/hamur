import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TRANSFER_LIST_LABELS,
  getTransferListActionLabel,
  getTransferListAnnouncement,
  getTransferListFocusAfterMove,
  getTransferListKeyshortcuts,
  getTransferListMove,
  getTransferListSelectionAfterMove,
  getTransferListSelectionOnSide,
  getTransferListShown,
  getTransferListSides,
  isTransferListActionApplicable,
} from '../src'

const ITEMS = ['a', 'b', 'c', 'd', 'e']

function move(options: Partial<Parameters<typeof getTransferListMove>[0]>) {
  const value = options.value ?? ['d']
  const sides = getTransferListSides({ items: ITEMS, value })
  return getTransferListMove({
    action: 'moveToTarget',
    cause: 'action',
    value,
    sourceSelection: [],
    targetSelection: [],
    sourceShown: sides.source,
    targetShown: sides.target,
    ...options,
  })
}

describe('getTransferListSides', () => {
  it('keeps items order on the available side and the value order on the chosen side', () => {
    expect(getTransferListSides({ items: ITEMS, value: ['e', 'b'] })).toEqual({
      source: ['a', 'c', 'd'],
      target: ['e', 'b'],
    })
  })

  it('shows an equal item once', () => {
    expect(getTransferListSides({ items: ['a', 'b', 'a'], value: [] }).source).toEqual(['a', 'b'])
  })

  it('keeps a value entry that is not in items', () => {
    expect(getTransferListSides({ items: ['a'], value: ['z'] }).target).toEqual(['z'])
  })
})

describe('getTransferListShown', () => {
  it('shows every item for an empty query', () => {
    expect(getTransferListShown({ items: ITEMS, query: '', filter: () => false })).toEqual(ITEMS)
    expect(
      getTransferListShown({ items: ITEMS, query: 'b', filter: (item, query) => item === query }),
    ).toEqual(['b'])
  })
})

describe('getTransferListMove', () => {
  it('appends the shown, enabled, selected items in available order', () => {
    expect(
      move({ sourceSelection: ['c', 'a', 'b'], isItemDisabled: (item) => item === 'b' }),
    ).toEqual({
      value: ['d', 'a', 'c'],
      moved: ['a', 'c'],
      from: 'source',
      to: 'target',
      action: 'moveToTarget',
    })
  })

  it('takes the focused item for a key only when nothing is selected', () => {
    expect(move({ cause: 'key', focused: 'c' })?.moved).toEqual(['c'])
    expect(move({ cause: 'key', focused: 'c', sourceSelection: ['a'] })?.moved).toEqual(['a'])
    expect(move({ cause: 'action', focused: 'c' })).toBeNull()
  })

  it('takes the double-clicked item alone', () => {
    expect(move({ cause: 'doubleClick', focused: 'c', sourceSelection: ['a'] })?.moved).toEqual([
      'c',
    ])
  })

  it('takes the selection for a drop of a selected item, else the dragged item', () => {
    expect(move({ cause: 'drop', focused: 'a', sourceSelection: ['a', 'b'] })?.moved).toEqual([
      'a',
      'b',
    ])
    expect(move({ cause: 'drop', focused: 'c', sourceSelection: ['a'] })?.moved).toEqual(['c'])
  })

  it('inserts at the drop index', () => {
    expect(move({ value: ['d', 'e'], sourceSelection: ['a'], dropIndex: 1 })?.value).toEqual([
      'd',
      'a',
      'e',
    ])
  })

  it('moves every shown enabled item with moveAll', () => {
    expect(
      move({
        action: 'moveAllToTarget',
        sourceShown: ['a', 'b'],
        isItemDisabled: (item) => item === 'b',
      })?.moved,
    ).toEqual(['a'])
  })

  it('returns items to the available side by removing them from the value', () => {
    expect(
      move({ action: 'moveToSource', value: ['d', 'a'], targetSelection: ['d'] }),
    ).toMatchObject({ value: ['a'], from: 'target', to: 'source' })
  })

  it('reorders one place and returns null at an edge', () => {
    expect(move({ action: 'moveDown', value: ['d', 'a'], targetSelection: ['d'] })).toMatchObject({
      value: ['a', 'd'],
      from: 'target',
      to: 'target',
    })
    expect(move({ action: 'moveUp', value: ['d', 'a'], targetSelection: ['d'] })).toBeNull()
  })

  it('names a reorder drop by its direction and ignores one that changes nothing', () => {
    const base = { value: ['a', 'b', 'c'], targetShown: ['a', 'b', 'c'], cause: 'drop' as const }
    expect(move({ ...base, action: 'moveDown', focused: 'c', dropIndex: 0 })?.action).toBe('moveUp')
    expect(move({ ...base, action: 'moveDown', focused: 'a', dropIndex: 3 })?.action).toBe(
      'moveDown',
    )
    expect(move({ ...base, action: 'moveDown', focused: 'a', dropIndex: 1 })).toBeNull()
  })

  it('returns null with nothing to move', () => {
    expect(move({})).toBeNull()
  })
})

describe('isTransferListActionApplicable', () => {
  const base = {
    value: ['a', 'b'],
    sourceSelection: [],
    targetSelection: ['b'],
    sourceShown: ['c'],
    targetShown: ['a', 'b'],
    reorderable: true,
    disabled: false,
    readOnly: false,
  }

  it('follows the selection, and every shown item for moveAll', () => {
    expect(isTransferListActionApplicable({ ...base, action: 'moveToTarget' })).toBe(false)
    expect(isTransferListActionApplicable({ ...base, action: 'moveAllToTarget' })).toBe(true)
    expect(isTransferListActionApplicable({ ...base, action: 'moveToSource' })).toBe(true)
  })

  it('applies moveUp and moveDown only where the selection can move and when reorderable', () => {
    expect(isTransferListActionApplicable({ ...base, action: 'moveUp' })).toBe(true)
    expect(isTransferListActionApplicable({ ...base, action: 'moveDown' })).toBe(false)
    expect(isTransferListActionApplicable({ ...base, action: 'moveUp', reorderable: false })).toBe(
      false,
    )
  })

  it('never applies while disabled or read-only', () => {
    expect(
      isTransferListActionApplicable({ ...base, action: 'moveAllToTarget', disabled: true }),
    ).toBe(false)
    expect(
      isTransferListActionApplicable({ ...base, action: 'moveAllToTarget', readOnly: true }),
    ).toBe(false)
  })
})

describe('selection', () => {
  it('drops the moved items', () => {
    expect(getTransferListSelectionAfterMove({ selection: ['a', 'b'], moved: ['a'] })).toEqual([
      'b',
    ])
  })

  it('keeps the same array when every item is still shown', () => {
    const selection = ['a']
    expect(getTransferListSelectionOnSide({ selection, shown: ['a', 'b'] })).toBe(selection)
    expect(getTransferListSelectionOnSide({ selection: ['a', 'z'], shown: ['a'] })).toEqual(['a'])
  })
})

describe('getTransferListFocusAfterMove', () => {
  it('goes to the next remaining item, else the previous one, else the list', () => {
    expect(
      getTransferListFocusAfterMove({ shown: ['a', 'b', 'c'], focused: 'b', moved: ['b'] }),
    ).toEqual({
      type: 'item',
      item: 'c',
    })
    expect(
      getTransferListFocusAfterMove({ shown: ['a', 'b', 'c'], focused: 'c', moved: ['b', 'c'] }),
    ).toEqual({ type: 'item', item: 'a' })
    expect(getTransferListFocusAfterMove({ shown: ['a'], focused: 'a', moved: ['a'] })).toEqual({
      type: 'list',
    })
  })

  it('stays on a focused item that did not move', () => {
    expect(
      getTransferListFocusAfterMove({ shown: ['a', 'b'], focused: 'b', moved: ['a'] }),
    ).toEqual({
      type: 'item',
      item: 'b',
    })
  })
})

describe('texts', () => {
  it('declares the keys of each action', () => {
    expect(getTransferListKeyshortcuts('moveToTarget', false)).toBe('Enter')
    expect(getTransferListKeyshortcuts('moveToSource', false)).toBe('Enter Delete Backspace')
    expect(getTransferListKeyshortcuts('moveUp', true)).toBe('Alt+ArrowUp')
    expect(getTransferListKeyshortcuts('moveDown', false)).toBeUndefined()
    expect(getTransferListKeyshortcuts('moveAllToTarget', true)).toBeUndefined()
  })

  it('formats the announcements', () => {
    const labels = DEFAULT_TRANSFER_LIST_LABELS
    expect(
      getTransferListAnnouncement('moved', labels, { count: 1, name: 'Sunroof', list: 'Chosen' }),
    ).toBe('Sunroof moved to Chosen')
    expect(getTransferListAnnouncement('moved', labels, { count: 2, list: 'Chosen' })).toBe(
      '2 items moved to Chosen',
    )
    expect(
      getTransferListAnnouncement('reordered', labels, {
        count: 1,
        name: 'Sunroof',
        position: 1,
        total: 2,
      }),
    ).toBe('Sunroof moved to position 1 of 2')
    expect(
      getTransferListAnnouncement('reordered', labels, { count: 2, position: 1, total: 3 }),
    ).toBe('2 items moved to position 1 of 3')
    expect(getTransferListAnnouncement('filtered', labels, { count: 0 })).toBe('No items match')
    expect(getTransferListAnnouncement('filtered', labels, { count: 1 })).toBe('1 item shown')
    expect(getTransferListAnnouncement('filtered', labels, { count: 2 })).toBe('2 items shown')
    expect(getTransferListAnnouncement('dragCanceled', labels, {})).toBe('Move canceled')
    expect(getTransferListActionLabel('moveAllToSource', labels, 'Available')).toBe(
      'Move all to Available',
    )
  })
})
