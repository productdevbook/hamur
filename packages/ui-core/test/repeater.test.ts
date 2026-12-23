import { describe, expect, it } from 'vitest'
import { renameErrors } from '../src/form-rows'
import {
  DEFAULT_REPEATER_LABELS,
  addRepeaterItem,
  getRepeaterAnnouncement,
  getRepeaterItemLabel,
  getRepeaterKey,
  getRepeaterLabels,
  getRepeaterLimitText,
  getRepeaterName,
  getRepeaterRename,
  getRepeaterRows,
  getRepeaterValueWarnings,
  isRepeaterAtMax,
  isRepeaterAtMin,
  isRepeaterRemovalActive,
  removeRepeaterItem,
} from '../src/repeater'

describe('getRepeaterKey', () => {
  it('is the item itself, its `id`, or what `getItemKey` returns', () => {
    expect(getRepeaterKey('a')).toBe('a')
    expect(getRepeaterKey(0)).toBe(0)
    expect(getRepeaterKey({ id: 7 })).toBe(7)
    expect(getRepeaterKey({ id: 7, code: 'x' }, (item) => item.code)).toBe('x')
  })

  it('is the item when it has none', () => {
    const item = {}
    expect(getRepeaterKey(item)).toBe(item)
    expect(getRepeaterKey(null)).toBe(null)
  })
})

describe('addRepeaterItem', () => {
  it.each([
    { index: undefined, value: ['a', 'b', 'x'], at: 2 },
    { index: 0, value: ['x', 'a', 'b'], at: 0 },
    { index: 1, value: ['a', 'x', 'b'], at: 1 },
    { index: 9, value: ['a', 'b', 'x'], at: 2 },
    { index: -3, value: ['x', 'a', 'b'], at: 0 },
  ])('puts the item at $at for the index $index', ({ index, value, at }) => {
    expect(addRepeaterItem(['a', 'b'], 'x', index)).toEqual({ value, index: at })
  })
})

describe('removeRepeaterItem', () => {
  it('removes the item with the key among equal ones', () => {
    const value = [
      { id: 1, price: '' },
      { id: 2, price: '' },
    ]
    expect(removeRepeaterItem(value, 2)).toEqual({ value: [value[0]], item: value[1], index: 1 })
    expect(value).toHaveLength(2)
  })

  it('is null for a key no item has', () => {
    expect(removeRepeaterItem(['a'], 'b')).toBe(null)
  })
})

describe('the limits', () => {
  it('are reached at the number, `max` never without one and `min` never at 0', () => {
    expect([isRepeaterAtMin(2, 1), isRepeaterAtMin(1, 1), isRepeaterAtMin(0, 1)]).toEqual([
      false,
      true,
      true,
    ])
    expect(isRepeaterAtMin(0, 0)).toBe(false)
    expect([isRepeaterAtMax(2, 3), isRepeaterAtMax(3, 3), isRepeaterAtMax(9, undefined)]).toEqual([
      false,
      true,
      false,
    ])
  })
})

describe('getRepeaterName', () => {
  it('joins the prefix, the place and the field with dots', () => {
    expect(getRepeaterName('lines', 0, 'price')).toBe('lines.0.price')
    expect(getRepeaterName('lines', 1)).toBe('lines.1')
    expect(getRepeaterName(undefined, 1, 'price')).toBe('1.price')
  })

  it('composes for a Repeater inside a row', () => {
    expect(getRepeaterName(getRepeaterName('lines', 1, 'taxes'), 2, 'rate')).toBe(
      'lines.1.taxes.2.rate',
    )
  })
})

describe('getRepeaterRows', () => {
  const removal = { item: 'b', key: 'b', index: 1, rest: ['a', 'c'] }
  const base = { value: ['a', 'c'], removal: null, name: 'lines' }

  it('gives each row its key, its place and its names', () => {
    const rows = getRepeaterRows(base)
    expect(rows.map(({ key, index, removed }) => ({ key, index, removed }))).toEqual([
      { key: 'a', index: 0, removed: false },
      { key: 'c', index: 1, removed: false },
    ])
    expect(rows[1].name('price')).toBe('lines.1.price')
  })

  it('keeps the removed row in its place without names', () => {
    const rows = getRepeaterRows({ ...base, removal })
    expect(rows.map((row) => row.key)).toEqual(['a', 'b', 'c'])
    expect(rows[1].removed).toBe(true)
    expect(rows[1].name('price')).toBe(undefined)
    expect(rows[2].name('price')).toBe('lines.1.price')
  })

  it('has the row once while the value still holds a removed item', () => {
    const value = ['a', 'b', 'c']
    expect(isRepeaterRemovalActive(removal, value)).toBe(false)
    const rows = getRepeaterRows({ ...base, value, removal })
    expect(rows.map((row) => [row.key, row.removed])).toEqual([
      ['a', false],
      ['b', false],
      ['c', false],
    ])
  })

  it('returns the rows it had while they are the same, and new ones for another place or name', () => {
    const previous = getRepeaterRows(base)
    expect(getRepeaterRows({ ...base, value: ['a', 'c'], previous })).toBe(previous)
    const moved = getRepeaterRows({ ...base, value: ['a', 'x', 'c'], previous })
    expect(moved[0]).toBe(previous[0])
    expect(moved[2]).not.toBe(previous[1])
    expect(getRepeaterRows({ ...base, name: 'rows', previous })[0].name()).toBe('rows.0')
  })
})

describe('getRepeaterRows with a key two items have', () => {
  it('returns the rows it had while they are the same', () => {
    const value = ['a', 'a', 'b']
    const previous = getRepeaterRows({ value, removal: null, name: 'lines', previous: undefined })
    expect(previous.map((row) => row.index)).toEqual([0, 1, 2])
    expect(getRepeaterRows({ value, removal: null, name: 'lines', previous })).toBe(previous)
  })
})

describe('getRepeaterRename', () => {
  const errors = {
    'lines.0.price': 'A',
    'lines.1.price': 'B',
    'lines.1.taxes.0.rate': 'BT',
    'lines.2': 'C',
    'lines.10.price': 'far',
    'lines.count': 'count',
    'lines2.0.price': 'other',
  }
  const rest = { 'lines.10.price': 'far', 'lines.count': 'count', 'lines2.0.price': 'other' }
  const renamed = (to: string[], from = ['a', 'b', 'c']) =>
    renameErrors(errors, getRepeaterRename('lines', from, to)!)

  it('moves the errors of the rows after a removed one and drops its own', () => {
    expect(renamed(['b', 'c'])).toEqual({
      ...rest,
      'lines.0.price': 'B',
      'lines.0.taxes.0.rate': 'BT',
      'lines.1': 'C',
    })
  })

  it('swaps the errors of rows that swapped', () => {
    expect(renamed(['b', 'a', 'c'])).toEqual({
      ...rest,
      'lines.0.price': 'B',
      'lines.0.taxes.0.rate': 'BT',
      'lines.1.price': 'A',
      'lines.2': 'C',
    })
  })

  it('makes place for a row that came back', () => {
    expect(renamed(['a', 'x', 'b', 'c'])).toEqual({
      ...rest,
      'lines.0.price': 'A',
      'lines.2.price': 'B',
      'lines.2.taxes.0.rate': 'BT',
      'lines.3': 'C',
    })
  })

  it('is null when no row changed its place, or two rows have one key', () => {
    expect(getRepeaterRename('lines', ['a', 'b'], ['a', 'b', 'c'])).toBe(null)
    expect(getRepeaterRename('lines', ['a', 'a'], ['a'])).toBe(null)
  })

  it('renames without a prefix', () => {
    expect(getRepeaterRename(undefined, ['a', 'b'], ['b'])!('1.price')).toBe('0.price')
  })
})

describe('renameErrors', () => {
  it('returns the same errors when no name changed', () => {
    const errors = { a: 'A' }
    expect(renameErrors(errors, (name) => name)).toBe(errors)
    expect(renameErrors(undefined, () => null)).toBe(undefined)
  })
})

describe('the texts', () => {
  const values = { name: 'item 2', position: 2, count: 3 }

  it('name a row by its place, or as the app does', () => {
    expect(getRepeaterItemLabel({}, 1, undefined)).toBe('item 2')
    expect(getRepeaterItemLabel('x', 1, (item, index) => `${item}${index}`)).toBe('x1')
  })

  it('announce a removal with Undo only when there is one', () => {
    const say = (undo: boolean, labels = DEFAULT_REPEATER_LABELS) =>
      getRepeaterAnnouncement('removed', labels, { ...values, undo })
    expect(say(true)).toBe('item 2 removed, 3 left. Undo is available.')
    expect(say(false)).toBe('item 2 removed, 3 left.')
    expect(say(true, getRepeaterLabels({ undoAvailable: '' }))).toBe('item 2 removed, 3 left.')
    expect(say(true, getRepeaterLabels({ removed: '' }))).toBe('')
  })

  it('announce a row that came back, and say the limits', () => {
    expect(getRepeaterAnnouncement('undone', DEFAULT_REPEATER_LABELS, values)).toBe(
      'item 2 restored, position 2 of 3',
    )
    const limits = { min: 1, max: 20 }
    expect(getRepeaterLimitText('atMax', DEFAULT_REPEATER_LABELS, limits)).toBe(
      'Limit of 20 reached',
    )
    expect(getRepeaterLimitText('atMin', DEFAULT_REPEATER_LABELS, limits)).toBe(
      'At least 1 required',
    )
  })
})

describe('getRepeaterValueWarnings', () => {
  it('warns for a missing and for a repeated key', () => {
    expect(getRepeaterValueWarnings(['a', { id: 1 }])).toEqual([])
    expect(getRepeaterValueWarnings([{}])).toHaveLength(1)
    expect(getRepeaterValueWarnings(['a', 'b', 'b'])[0]).toContain('"b"')
  })
})
