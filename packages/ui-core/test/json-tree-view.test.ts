import { describe, expect, it } from 'vitest'
import {
  DEFAULT_JSON_TREE_VIEW_LABELS,
  createJsonTreeViewNodes,
  encodeJsonPointerToken,
  formatJsonTreeViewPath,
  getJsonTreeViewContainerIds,
  getJsonTreeViewCopyText,
  getJsonTreeViewCountLabel,
  getJsonTreeViewDefaultExpanded,
  getJsonTreeViewKeyText,
  getJsonTreeViewLabels,
  getJsonTreeViewMatchAnnouncement,
  getJsonTreeViewMatchRanges,
  getJsonTreeViewRanges,
  getJsonTreeViewText,
  getJsonTreeViewType,
  getJsonTreeViewValueMatchRanges,
  matchJsonTreeViewNode,
  splitJsonTreeViewText,
} from '../src/json-tree-view'
import type { JsonTreeViewNode } from '../src/json-tree-view'

const PERSON = {
  name: 'Ada',
  age: 36,
  tags: ['math', 'logic'],
  address: { city: 'London' },
  active: true,
  spouse: null,
}

const withHole = (list: unknown[], index: number) => {
  delete list[index]
  return list
}

const leaf = (overrides: Partial<JsonTreeViewNode>): JsonTreeViewNode => ({
  id: '/x',
  type: 'string',
  key: 'x',
  value: 'x',
  path: ['x'],
  level: 1,
  count: null,
  range: null,
  text: '"x"',
  ...overrides,
})

describe('getJsonTreeViewType and getJsonTreeViewText', () => {
  it.each([
    { name: 'a string', value: 'a "b"\n', type: 'string', text: '"a \\"b\\"\\n"' },
    { name: 'a number', value: 42.5, type: 'number', text: '42.5' },
    { name: 'NaN', value: NaN, type: 'number', text: 'NaN' },
    { name: 'Infinity', value: Infinity, type: 'number', text: 'Infinity' },
    { name: '-Infinity', value: -Infinity, type: 'number', text: '-Infinity' },
    { name: '-0', value: -0, type: 'number', text: '-0' },
    { name: 'a boolean', value: false, type: 'boolean', text: 'false' },
    { name: 'null', value: null, type: 'null', text: 'null' },
    { name: 'undefined', value: undefined, type: 'undefined', text: 'undefined' },
    { name: 'a function', value: () => {}, type: 'undefined', text: 'undefined' },
    {
      name: 'a bigint',
      value: 12345678901234567890n,
      type: 'bigint',
      text: '12345678901234567890',
    },
    {
      name: 'a date',
      value: new Date(Date.UTC(2026, 10, 13)),
      type: 'date',
      text: '2026-11-13T00:00:00.000Z',
    },
    { name: 'an invalid date', value: new Date(NaN), type: 'date', text: 'Invalid Date' },
    { name: 'an empty object', value: {}, type: 'object', text: '{}' },
    { name: 'an object', value: { a: 1 }, type: 'object', text: '{…}' },
    { name: 'an object of a function only', value: { f() {} }, type: 'object', text: '{}' },
    { name: 'an empty array', value: [], type: 'array', text: '[]' },
    { name: 'an array', value: [1], type: 'array', text: '[…]' },
  ] as const)('$name', ({ value, type, text }) => {
    expect(getJsonTreeViewType(value)).toBe(type)
    expect(getJsonTreeViewText(value, type)).toBe(text)
  })

  it('writes circular and range from the labels', () => {
    expect(getJsonTreeViewText({}, 'circular')).toBe('[Circular]')
    expect(getJsonTreeViewText([], 'range')).toBe('')
    const labels = getJsonTreeViewLabels({ circular: '↻', types: { bigint: 'bigint' } })
    expect(getJsonTreeViewText({}, 'circular', labels)).toBe('↻')
    expect(labels.types.bigint).toBe('bigint')
    expect(labels.types.string).toBe('string')
  })
})

describe('identity', () => {
  it.each([
    { name: 'a plain key', token: 'name', encoded: 'name' },
    { name: 'a tilde', token: 'm~n', encoded: 'm~0n' },
    { name: 'a slash', token: 'a/b', encoded: 'a~1b' },
    { name: 'a tilde before a one', token: '~1', encoded: '~01' },
    { name: 'the empty key', token: '', encoded: '' },
    { name: 'an index', token: 7, encoded: '7' },
  ])('encodes $name', ({ token, encoded }) => {
    expect(encodeJsonPointerToken(token)).toBe(encoded)
  })

  it('gives each member its pointer, in the order JavaScript holds the keys', () => {
    const nodes = createJsonTreeViewNodes({ b: 1, 10: 2, 2: 3, 'a/b': 4, 'm~n': 5, '': 6 })
    expect(nodes.rootIds).toEqual(['/2', '/10', '/b', '/a~1b', '/m~0n', '/'])
    expect(nodes.roots.map((node) => node.key)).toEqual(['2', '10', 'b', 'a/b', 'm~n', ''])
  })

  it('sorts keys numerically with sortKeys and never sorts arrays', () => {
    const nodes = createJsonTreeViewNodes(
      { b: 1, 10: 2, 2: 3, 'a/b': 4, 'm~n': 5, list: [3, 1] },
      { sortKeys: true },
    )
    expect(nodes.roots.map((node) => node.key)).toEqual(['2', '10', 'a/b', 'b', 'list', 'm~n'])
    expect(nodes.getChildren('/list')!.map((node) => node.value)).toEqual([3, 1])
    const reversed = createJsonTreeViewNodes(
      { a: 1, b: 2 },
      { sortKeys: (a, b) => b.localeCompare(a) },
    )
    expect(reversed.rootIds).toEqual(['/b', '/a'])
  })

  it('describes a member with its path, level and count', () => {
    const nodes = createJsonTreeViewNodes(PERSON)
    const [tag] = nodes.getChildren('/tags')!
    expect(tag).toMatchObject({
      id: '/tags/0',
      type: 'string',
      key: 0,
      value: 'math',
      path: ['tags', 0],
      level: 2,
      count: null,
      range: null,
      text: '"math"',
    })
    expect(nodes.getNode('/address')).toMatchObject({ type: 'object', count: 1, level: 1 })
    expect(nodes.isContainer('/address')).toBe(true)
    expect(nodes.isContainer('/name')).toBe(false)
  })

  it.each([
    { name: 'a primitive', value: 42, text: '42' },
    { name: 'an empty object', value: {}, text: '{}' },
    { name: 'an empty array', value: [], text: '[]' },
    { name: 'undefined', value: undefined, text: 'undefined' },
  ])('shows $name as one keyless leaf with id ""', ({ value, text }) => {
    const nodes = createJsonTreeViewNodes(value)
    expect(nodes.roots).toHaveLength(1)
    expect(nodes.roots[0]).toMatchObject({ id: '', key: null, level: 1, text })
    expect(nodes.isContainer('')).toBe(false)
    expect(nodes.getChildren('')).toBeUndefined()
  })
})

describe('values JSON cannot hold', () => {
  it('leaves functions and symbols out of objects, shows them as undefined in arrays, and warns', () => {
    const warnings: unknown[] = []
    const nodes = createJsonTreeViewNodes(
      { f() {}, s: Symbol('s'), list: withHole([1, () => {}, undefined, 3], 2) },
      { onWarning: (kind, path) => warnings.push([kind, formatJsonTreeViewPath(path)]) },
    )
    expect(nodes.rootIds).toEqual(['/list'])
    expect(nodes.getChildren('/list')!.map((node) => node.text)).toEqual([
      '1',
      'undefined',
      'undefined',
      '3',
    ])
    expect(warnings).toContainEqual(['omitted', "$['f']"])
    expect(warnings).toContainEqual(['omitted', "$['list'][1]"])
  })

  it('shows toJSON results, and Maps as empty objects with a warning', () => {
    const warnings: unknown[] = []
    const nodes = createJsonTreeViewNodes(
      { money: { toJSON: () => '1.00 EUR' }, map: new Map([[1, 2]]), bytes: new Uint8Array(2) },
      { onWarning: (kind) => warnings.push(kind) },
    )
    expect(nodes.getNode('/money')).toMatchObject({ type: 'string', text: '"1.00 EUR"' })
    expect(nodes.getNode('/map')).toMatchObject({ type: 'object', text: '{}' })
    expect(warnings).toEqual(['map', 'typed array'])
  })

  it('makes a member that points at the whole value circular', () => {
    const value: Record<string, unknown> = { a: 1 }
    value.me = value
    expect(createJsonTreeViewNodes(value).getNode('/me')).toMatchObject({ type: 'circular' })
  })

  it('warns for an object whose members are all functions, though it is an empty leaf', () => {
    const warnings: unknown[] = []
    const nodes = createJsonTreeViewNodes(
      { first: () => 1, second: Symbol('s') },
      { onWarning: (kind, path) => warnings.push([kind, formatJsonTreeViewPath(path)]) },
    )
    expect(nodes.roots[0]).toMatchObject({ id: '', text: '{}' })
    expect(warnings).toEqual([['omitted', "$['first']"]])
  })

  it('makes an ancestor a circular leaf and shows an object shared by two paths twice', () => {
    const shared = { x: 1 }
    const cycle: Record<string, unknown> = { first: shared, second: shared }
    cycle.child = { parent: cycle }
    const nodes = createJsonTreeViewNodes(cycle)
    expect(nodes.getChildren('/child')![0]).toMatchObject({
      type: 'circular',
      text: '[Circular]',
      count: null,
    })
    expect(nodes.isContainer('/child/parent')).toBe(false)
    expect(nodes.getNode('/first')).toMatchObject({ type: 'object', count: 1 })
    expect(nodes.getNode('/second')).toMatchObject({ type: 'object', count: 1 })
  })
})

describe('ranges', () => {
  it.each([
    { length: 100, expected: null },
    {
      length: 101,
      expected: { count: 2, first: { start: 0, end: 99 }, last: { start: 100, end: 100 } },
    },
    {
      length: 250,
      expected: { count: 3, first: { start: 0, end: 99 }, last: { start: 200, end: 249 } },
    },
    {
      length: 10_000,
      expected: { count: 100, first: { start: 0, end: 99 }, last: { start: 9900, end: 9999 } },
    },
    {
      length: 100_000,
      expected: { count: 100, first: { start: 0, end: 999 }, last: { start: 99_000, end: 99_999 } },
    },
    {
      length: 1_000_000,
      expected: {
        count: 100,
        first: { start: 0, end: 9999 },
        last: { start: 990_000, end: 999_999 },
      },
    },
  ])('divides $length members', ({ length, expected }) => {
    const ranges = getJsonTreeViewRanges(length, 100)
    if (expected === null) {
      expect(ranges).toBeNull()
      return
    }
    expect(ranges).toHaveLength(expected.count)
    expect(ranges![0]).toEqual(expected.first)
    expect(ranges!.at(-1)).toEqual(expected.last)
  })

  it('still splits under a threshold below 100, and never with Infinity', () => {
    const ranges = getJsonTreeViewRanges(50, 20)
    expect(ranges).toHaveLength(5)
    expect(ranges![0]).toEqual({ start: 0, end: 9 })
    expect(getJsonTreeViewRanges(100, 20)).toHaveLength(10)
    expect(getJsonTreeViewRanges(250, Infinity)).toBeNull()
  })

  it('nests ranges while one is still over the threshold', () => {
    const nodes = createJsonTreeViewNodes(
      Array.from({ length: 50 }, (_, i) => i),
      {
        rangeThreshold: 5,
      },
    )
    expect(nodes.rootIds[0]).toBe('/~r0-9')
    expect(nodes.getChildIds('/~r0-9')).toEqual(
      Array.from({ length: 10 }, (_, i) => `/~r${i}-${i}`),
    )
    expect(nodes.getChildIds('/~r3-3')).toEqual(['/3'])
  })

  it('nests ranges, keeps members on their own pointers and leaves ranges out of paths', () => {
    const nodes = createJsonTreeViewNodes({ items: Array.from({ length: 100_000 }, (_, i) => i) })
    const top = nodes.getChildren('/items')!
    expect(top).toHaveLength(100)
    expect(top[0]).toMatchObject({
      id: '/items/~r0-999',
      type: 'range',
      key: null,
      count: 1000,
      path: ['items'],
      level: 2,
      range: { start: 0, end: 999 },
    })
    expect(getJsonTreeViewKeyText(top[0])).toBe('[0…999]')
    const inner = nodes.getChildren('/items/~r1000-1999')!
    expect(inner).toHaveLength(10)
    expect(inner[0].id).toBe('/items/~r1000-1099')
    const members = nodes.getChildren(inner[0].id)!
    expect(members[0]).toMatchObject({
      id: '/items/1000',
      key: 1000,
      path: ['items', 1000],
      level: 4,
    })
    expect(members).toHaveLength(100)
  })

  it('builds only the open containers of a 100 000-node value at depth 1', () => {
    const value = {
      data: Array.from({ length: 1000 }, (_, i) => ({ id: i, tags: Array(98).fill('t') })),
      meta: { total: 1000 },
    }
    const nodes = createJsonTreeViewNodes(value)
    const expanded = getJsonTreeViewDefaultExpanded(nodes, 1)
    expect(expanded).toEqual(['/data', '/meta'])
    expect(nodes.getNode('/data')!.count).toBe(1000)
    // The roots, the 10 ranges of `data` and the member of `meta`: nothing below a range.
    expect(nodes.size).toBe(2 + 10 + 1)
  })

  it('never opens a range by depth, and getJsonTreeViewContainerIds opens all or to a depth', () => {
    const value = { list: Array.from({ length: 150 }, (_, i) => [i]), obj: { a: { b: 1 } } }
    const nodes = createJsonTreeViewNodes(value)
    expect(getJsonTreeViewDefaultExpanded(nodes, 3)).toEqual(['/list', '/obj', '/obj/a'])
    expect(getJsonTreeViewContainerIds(value, { depth: 1 })).toEqual(['/list', '/obj'])
    const all = getJsonTreeViewContainerIds(value)
    expect(all).toContain('/list/~r0-99')
    expect(all).toContain('/list/149')
    expect(all).toContain('/obj/a')
    expect(all).toHaveLength(2 + 2 + 150 + 1)
  })
})

describe('getJsonTreeViewCopyText', () => {
  it('copies a string raw and other leaves as their text', () => {
    expect(getJsonTreeViewCopyText(leaf({ value: 'a "b"', text: '"a \\"b\\""' }))).toBe('a "b"')
    expect(getJsonTreeViewCopyText(leaf({ type: 'number', value: 36, text: '36' }))).toBe('36')
    expect(getJsonTreeViewCopyText(leaf({ type: 'bigint', value: 1n, text: '1' }))).toBe('1')
  })

  it('writes a container as 2-space JSON that holds bigints, dates, cycles and non-finite numbers', () => {
    const cycle: Record<string, unknown> = {
      big: 12345678901234567890n,
      when: new Date(Date.UTC(2026, 0, 1)),
      bad: new Date(NaN),
      nan: NaN,
      gone: undefined,
      fn() {},
      list: [undefined, () => {}, Infinity, -0],
    }
    cycle.self = cycle
    const nodes = createJsonTreeViewNodes({ root: cycle })
    const text = getJsonTreeViewCopyText(nodes.getNode('/root')!)
    expect(text).toBe(
      [
        '{',
        '  "big": 12345678901234567890,',
        '  "when": "2026-01-01T00:00:00.000Z",',
        '  "bad": null,',
        '  "nan": null,',
        '  "list": [',
        '    null,',
        '    null,',
        '    null,',
        '    0',
        '  ],',
        '  "self": "[Circular]"',
        '}',
      ].join('\n'),
    )
  })

  it('copies a range as the array of its slice and never throws on a throwing getter', () => {
    const nodes = createJsonTreeViewNodes(Array.from({ length: 150 }, (_, i) => i))
    const range = nodes.roots[1]
    expect(JSON.parse(getJsonTreeViewCopyText(range))).toEqual(
      Array.from({ length: 50 }, (_, i) => i + 100),
    )
    const hostile = {
      get boom() {
        throw new Error('no')
      },
      ok: 1,
    }
    expect(getJsonTreeViewCopyText(leaf({ type: 'object', value: hostile, count: 2 }))).toBe(
      '{\n  "ok": 1\n}',
    )
  })
})

describe('formatJsonTreeViewPath', () => {
  it('writes the RFC 9535 Normalized Path, escaping names as section 2.7 says', () => {
    expect(formatJsonTreeViewPath([])).toBe('$')
    expect(formatJsonTreeViewPath(['data', 'items', 0])).toBe("$['data']['items'][0]")
    expect(formatJsonTreeViewPath(["it's", 'a\\b'])).toBe("$['it\\'s']['a\\\\b']")
    expect(formatJsonTreeViewPath(['\b\t\n\f\r'])).toBe("$['\\b\\t\\n\\f\\r']")
    expect(formatJsonTreeViewPath(['\u0000\u000b\u001f"'])).toBe("$['\\u0000\\u000b\\u001f\"']")
  })
})

describe('search', () => {
  const nodes = createJsonTreeViewNodes(PERSON)
  const city = nodes.getChildren('/address')![0]
  const address = nodes.getNode('/address')!

  it('matches keys, primitive values or both', () => {
    expect(matchJsonTreeViewNode(city, 'lon')).toBe(true)
    expect(matchJsonTreeViewNode(city, 'lon', 'keys')).toBe(false)
    expect(matchJsonTreeViewNode(city, 'CIT', 'keys')).toBe(true)
    expect(matchJsonTreeViewNode(address, 'lon')).toBe(false)
    expect(matchJsonTreeViewNode(nodes.getNode('/spouse')!, 'nul', 'values')).toBe(true)
    expect(matchJsonTreeViewNode(city, '"')).toBe(false)
    expect(matchJsonTreeViewNode(city, '')).toBe(false)
  })

  it('lower-cases in the locale: Turkish dotted I, German sharp s', () => {
    const turkish = leaf({ key: 'İSTANBUL', value: 'x' })
    expect(matchJsonTreeViewNode(turkish, 'istanbul', 'keys', 'tr')).toBe(true)
    expect(getJsonTreeViewMatchRanges('İSTANBUL', 'ist', 'tr')).toEqual([{ start: 0, end: 3 }])
    expect(getJsonTreeViewMatchRanges('İstanbul', 'stan', 'en')).toEqual([{ start: 1, end: 5 }])
    expect(getJsonTreeViewMatchRanges('STRAẞE', 'straße', 'de')).toEqual([{ start: 0, end: 6 }])
  })

  it.each(['a"b', 'a\nb', 'a\\b'])('marks the escaped display of %j', (query) => {
    const value = '🙂\t' + query + ' ' + query
    const node = createJsonTreeViewNodes({ value }).getNode('/value')!
    expect(matchJsonTreeViewNode(node, query, 'values')).toBe(true)
    const ranges = getJsonTreeViewValueMatchRanges(node, query, 'values')
    const escaped = JSON.stringify(query).slice(1, -1)
    expect(ranges.map(({ start, end }) => node.text.slice(start, end))).toEqual([escaped, escaped])
  })

  it('marks every occurrence, inside a string Value the quotes excluded', () => {
    expect(getJsonTreeViewMatchRanges('banana', 'an')).toEqual([
      { start: 1, end: 3 },
      { start: 3, end: 5 },
    ])
    expect(getJsonTreeViewValueMatchRanges(city, 'lon')).toEqual([{ start: 1, end: 4 }])
    expect(getJsonTreeViewValueMatchRanges(city, 'lon', 'keys')).toEqual([])
    expect(splitJsonTreeViewText('"London"', [{ start: 1, end: 4 }])).toEqual([
      { text: '"', match: false },
      { text: 'Lon', match: true },
      { text: 'don"', match: false },
    ])
  })
})

describe('texts', () => {
  it('counts keys and items in the locale, and announces matches', () => {
    const nodes = createJsonTreeViewNodes(PERSON)
    expect(getJsonTreeViewCountLabel(nodes.getNode('/tags')!)).toBe('2 items')
    expect(getJsonTreeViewCountLabel(nodes.getNode('/address')!)).toBe('1 key')
    expect(getJsonTreeViewCountLabel(nodes.getNode('/name')!)).toBe('')
    expect(getJsonTreeViewCountLabel(leaf({ type: 'array', count: 12_000 }), undefined, 'de')).toBe(
      '12.000 items',
    )
    expect(getJsonTreeViewMatchAnnouncement(0)).toBe(DEFAULT_JSON_TREE_VIEW_LABELS.noMatches)
    expect(getJsonTreeViewMatchAnnouncement(1)).toBe('1 match')
    expect(getJsonTreeViewMatchAnnouncement(3)).toBe('3 matches')
  })
})
