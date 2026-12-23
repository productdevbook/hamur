import { describe, expect, it } from 'vitest'
import { normalizeMentionInputTriggers } from '../src/mention-input'
import {
  closeTokenFieldHistory,
  createTokenFieldHistory,
  createTokenFieldToken,
  foldTokenFieldValue,
  getTokenFieldDeletion,
  getTokenFieldDeletionType,
  getTokenFieldFormValue,
  getTokenFieldHistoryAction,
  getTokenFieldInputAria,
  getTokenFieldInsertion,
  getTokenFieldLabels,
  getTokenFieldLength,
  getTokenFieldMovedToken,
  getTokenFieldQuery,
  getTokenFieldRun,
  getTokenFieldText,
  getTokenFieldTriggerText,
  hasTokenFieldStructure,
  isSameTokenFieldValue,
  mapTokenFieldSelection,
  moveTokenFieldHistory,
  normalizeTokenFieldText,
  normalizeTokenFieldValue,
  parseTokenField,
  recordTokenFieldHistory,
  replaceTokenFieldRange,
  serializeTokenField,
  sliceTokenField,
  TOKEN_FIELD_HISTORY_PAUSE,
  tokenizeTokenFieldText,
} from '../src/token-field'
import type { TokenFieldEditKind, TokenFieldSegment, TokenFieldValue } from '../src/token-field'

const text = (value: string): TokenFieldSegment => ({ type: 'text', text: value })
const ann = createTokenFieldToken({ text: 'Ann', kind: 'person', value: 1 })
const bob = createTokenFieldToken({ text: 'Bob', kind: 'person', value: 2 })
const at = (anchor: number, focus = anchor) => ({ anchor, focus })
const triggers = (given: Parameters<typeof normalizeMentionInputTriggers>[0]) =>
  normalizeMentionInputTriggers(given).triggers

describe('the value', () => {
  it('drops empty texts and joins adjacent ones, and keeps a normalized value as it is', () => {
    expect(normalizeTokenFieldValue([text(''), text('a'), text('b'), ann, text('')])).toEqual([
      text('ab'),
      ann,
    ])
    const value = [text('a'), ann]
    expect(normalizeTokenFieldValue(value)).toBe(value)
  })

  it('counts a token as one position and a text by its length', () => {
    expect(getTokenFieldLength([])).toBe(0)
    expect(getTokenFieldLength([text('ab'), ann, bob, text('c')])).toBe(5)
  })

  it.each([
    {
      name: 'inside a text',
      start: 1,
      end: 2,
      insert: [ann],
      out: [text('a'), ann, text('c')],
      caret: 2,
    },
    { name: 'at the start', start: 0, end: 0, insert: [ann], out: [ann, text('abc')], caret: 1 },
    { name: 'at the end', start: 3, end: 3, insert: [ann], out: [text('abc'), ann], caret: 4 },
    { name: 'everything', start: 0, end: 3, insert: [], out: [], caret: 0 },
  ])('replaces a range $name', ({ start, end, insert, out, caret }) => {
    expect(replaceTokenFieldRange([text('abc')], start, end, insert)).toEqual({ value: out, caret })
  })

  it('inserts into an empty value and joins the texts beside a removed token', () => {
    expect(replaceTokenFieldRange([], 0, 0, [text('a')])).toEqual({ value: [text('a')], caret: 1 })
    expect(replaceTokenFieldRange([text('a'), ann, text('b')], 1, 2, []).value).toEqual([
      text('ab'),
    ])
  })

  it('slices tokens whole', () => {
    expect(sliceTokenField([text('ab'), ann, bob, text('cd')], 1, 4)).toEqual([text('b'), ann, bob])
    expect(sliceTokenField([ann], 1, 1)).toEqual([])
  })

  it('finds the run of text at a position, between two tokens too', () => {
    const value = [text('ab'), ann, bob, text('cd')]
    expect(getTokenFieldRun(value, 2)).toEqual({ start: 0, end: 2, text: 'ab' })
    expect(getTokenFieldRun(value, 3)).toEqual({ start: 3, end: 3, text: '' })
    expect(getTokenFieldRun(value, 4)).toEqual({ start: 4, end: 6, text: 'cd' })
  })

  it('finds tokens and line breaks in a range', () => {
    expect(hasTokenFieldStructure([text('ab'), ann], 0, 2)).toBe(false)
    expect(hasTokenFieldStructure([text('ab'), ann], 1, 3)).toBe(true)
    expect(hasTokenFieldStructure([text('a\nb')], 1, 2)).toBe(true)
  })

  it('compares by content', () => {
    const copy = JSON.parse(JSON.stringify([text('a'), ann])) as TokenFieldValue
    expect(isSameTokenFieldValue([text('a'), ann], copy)).toBe(true)
    expect(isSameTokenFieldValue([ann], [{ ...ann, value: 2 }])).toBe(false)
    expect(isSameTokenFieldValue([ann], [{ ...ann, kind: 'team' }])).toBe(false)
  })

  it('folds line breaks to spaces on one line, and in token texts always', () => {
    expect(normalizeTokenFieldText('a\r\nb\rc', true)).toBe('a\nb\nc')
    expect(normalizeTokenFieldText('a\r\nb', false)).toBe('a b')
    expect(foldTokenFieldValue([text('a\nb'), { ...ann, text: 'A\nB' }], true)).toEqual([
      text('a\nb'),
      { ...ann, text: 'A B' },
    ])
  })
})

describe('the caret after the value was replaced', () => {
  it.each([
    { name: 'text added before it', next: [text('xxabcd')], from: 3, to: 5 },
    { name: 'text added after it', next: [text('abcdxx')], from: 2, to: 2 },
    { name: 'the text it was in removed', next: [], from: 3, to: 0 },
  ])('keeps its place with $name', ({ next, from, to }) => {
    expect(mapTokenFieldSelection([text('abcd')], next, at(from))).toEqual(at(to))
  })
})

describe('deletions', () => {
  const remove = (
    value: TokenFieldValue,
    position: number,
    unit: 'character' | 'word' | 'line',
    backward = true,
    locale = 'en',
  ) => {
    const { start, end } = getTokenFieldDeletion({ value, position, unit, backward, locale })
    return [start, end]
  }

  it('removes a token whole, whatever the unit', () => {
    const value = [text('hi '), ann, text(' yo')]
    expect(remove(value, 4, 'character')).toEqual([3, 4])
    expect(remove(value, 4, 'word')).toEqual([3, 4])
    expect(remove(value, 3, 'character', false)).toEqual([3, 4])
    expect(remove(value, 3, 'word', false)).toEqual([3, 4])
  })

  it('removes nothing at the ends', () => {
    expect(remove([], 0, 'character')).toEqual([0, 0])
    expect(remove([ann], 0, 'character')).toEqual([0, 0])
    expect(remove([ann], 1, 'word', false)).toEqual([1, 1])
  })

  it('removes a whole grapheme', () => {
    const family = '👩‍👩‍👧'
    expect(remove([text(`a${family}`)], 1 + family.length, 'character')).toEqual([
      1,
      1 + family.length,
    ])
    expect(remove([text(`${family}a`)], 0, 'character', false)).toEqual([0, family.length])
  })

  it('removes a word with the space between it and the caret, and stops at a token', () => {
    expect(remove([text('one two ')], 8, 'word')).toEqual([4, 8])
    expect(remove([text('one two')], 3, 'word', false)).toEqual([3, 7])
    expect(remove([text('one '), ann, text('two')], 8, 'word')).toEqual([5, 8])
  })

  it('removes one word of a text without spaces', () => {
    const [start, end] = remove([text('東京都に行く')], 6, 'word', true, 'ja')
    expect(end).toBe(6)
    expect(start).toBeGreaterThan(0)
  })

  it('removes to the line break, then the line break', () => {
    const value = [text('ab\ncd'), ann]
    expect(remove(value, 6, 'line')).toEqual([3, 6])
    expect(remove(value, 3, 'line')).toEqual([2, 3])
    expect(remove(value, 3, 'word')).toEqual([2, 3])
  })

  it('reads the input types', () => {
    expect(getTokenFieldDeletionType('deleteWordForward')).toEqual({
      unit: 'word',
      backward: false,
      soft: false,
    })
    expect(getTokenFieldDeletionType('deleteSoftLineBackward')).toEqual({
      unit: 'line',
      backward: true,
      soft: true,
    })
    expect(getTokenFieldDeletionType('deleteByCut')).toBeNull()
  })
})

describe('the history', () => {
  const start = createTokenFieldHistory({ value: [], selection: at(0) })
  const edit = (
    history: typeof start,
    value: string,
    time: number,
    kind: TokenFieldEditKind = 'insert',
  ) =>
    recordTokenFieldHistory(history, {
      kind,
      before: history.present.selection,
      after: { value: [text(value)], selection: at(value.length) },
      time,
    })
  const undone = (history: typeof start) => moveTokenFieldHistory(history, 'undo')?.present.value

  it('undoes one burst of typing at once', () => {
    expect(undone(edit(edit(start, 'a', 0), 'ab', 100))).toEqual([])
  })

  it.each([
    {
      name: 'a pause',
      next: (history: typeof start) => edit(history, 'ab', 101 + TOKEN_FIELD_HISTORY_PAUSE),
    },
    {
      name: 'a moved caret',
      next: (history: typeof start) => edit(closeTokenFieldHistory(history), 'ab', 101),
    },
    { name: 'another kind', next: (history: typeof start) => edit(history, 'ab', 101, 'step') },
  ])('starts a new step after $name', ({ next }) => {
    expect(undone(next(edit(start, 'a', 100)))).toEqual([text('a')])
  })

  it('redoes, until a new edit drops what was undone', () => {
    const history = moveTokenFieldHistory(edit(start, 'a', 0), 'undo')!
    expect(moveTokenFieldHistory(history, 'redo')?.present).toEqual({
      value: [text('a')],
      selection: at(1),
    })
    expect(moveTokenFieldHistory(edit(history, 'b', 10), 'redo')).toBeNull()
    expect(moveTokenFieldHistory(history, 'undo')).toBeNull()
  })

  it.each([
    { name: 'Control+Z', keys: { ctrlKey: true, key: 'z' }, apple: false, action: 'undo' },
    {
      name: 'Control+Shift+Z',
      keys: { ctrlKey: true, shiftKey: true, key: 'Z' },
      apple: false,
      action: 'redo',
    },
    { name: 'Control+Y', keys: { ctrlKey: true, key: 'y' }, apple: false, action: 'redo' },
    {
      name: 'Command+Z on an Apple keyboard',
      keys: { metaKey: true, key: 'z' },
      apple: true,
      action: 'undo',
    },
    {
      name: 'Control+Y on an Apple keyboard',
      keys: { ctrlKey: true, key: 'y' },
      apple: true,
      action: null,
    },
    {
      name: 'AltGr+Z',
      keys: { ctrlKey: true, altKey: true, key: 'z' },
      apple: false,
      action: null,
    },
  ])('reads $name', ({ keys, apple, action }) => {
    const none = { ctrlKey: false, metaKey: false, shiftKey: false, altKey: false }
    expect(getTokenFieldHistoryAction({ ...none, ...keys }, apple)).toBe(action)
  })
})

describe('the clipboard', () => {
  it('gives back what it wrote, with the plain text beside it', () => {
    const value = [text('hi '), ann]
    const data = serializeTokenField(value)
    expect(data.text).toBe('hi Ann')
    expect(parseTokenField(data.segments!)).toEqual(value)
  })

  it('writes the text alone when a token holds what JSON cannot', () => {
    expect(serializeTokenField([{ ...ann, value: 1n }])).toEqual({ text: 'Ann', segments: null })
  })

  it.each([
    { name: 'no JSON', data: '<b>x</b>' },
    { name: 'no list', data: '{"type":"text","text":"a"}' },
    { name: 'a text that is no string', data: '[{"type":"text","text":{"a":1}}]' },
    { name: 'an unknown type', data: '[{"type":"image","text":"a"}]' },
    { name: 'a token without text', data: '[{"type":"token","text":""}]' },
    { name: 'a kind that is no string', data: '[{"type":"token","text":"a","kind":{}}]' },
    { name: 'null', data: '[null]' },
  ])('refuses $name', ({ data }) => {
    expect(parseTokenField(data)).toBeNull()
  })

  it('keeps only the known fields', () => {
    expect(parseTokenField('[{"type":"token","text":"a","onclick":"x"}]')).toEqual([
      { type: 'token', text: 'a' },
    ])
  })

  it('takes over a tokenized text only when it holds a token', () => {
    expect(tokenizeTokenFieldText('a', () => [text('a')])).toBeNull()
    expect(tokenizeTokenFieldText('a', undefined)).toBeNull()
    expect(tokenizeTokenFieldText('a', () => [text(''), ann])).toEqual([ann])
  })
})

describe('the query', () => {
  const query = (value: TokenFieldValue, position: number, given: string | null = '@') =>
    getTokenFieldQuery({
      value,
      selection: at(position),
      triggers: given === null ? null : triggers(given),
    })

  it('is at positions of the value, and a token starts it afresh', () => {
    expect(query([text('hi '), ann, text('@bo')], 7)).toEqual({
      trigger: '@',
      text: 'bo',
      start: 4,
      end: 7,
    })
    expect(query([text('@b'), ann, text('o')], 4)).toBeNull()
  })

  it('needs a caret', () => {
    expect(
      getTokenFieldQuery({ value: [text('@bo')], selection: at(1, 3), triggers: triggers('@') }),
    ).toBeNull()
  })

  it('is the trimmed run of text without a trigger', () => {
    expect(query([ann, text('  bo')], 5, null)).toEqual({
      trigger: '',
      text: 'bo',
      start: 3,
      end: 5,
    })
    expect(query([ann], 1, null)).toEqual({ trigger: '', text: '', start: 1, end: 1 })
  })

  it('takes a start-of-line trigger at the start of the field, not after a token', () => {
    const slash = triggers([{ char: '/', startOfLine: true }])
    const read = (value: TokenFieldValue, position: number) =>
      getTokenFieldQuery({ value, selection: at(position), triggers: slash })
    expect(read([text('/a')], 2)?.text).toBe('a')
    expect(read([ann, text('/a')], 3)).toBeNull()
  })

  it('leaves the suffix out when a space follows', () => {
    const insert = (value: TokenFieldValue, end: number) =>
      getTokenFieldInsertion({ value, end, item: { text: 'Ann' }, suffix: ' ' })
    expect(insert([text('@a')], 2)).toEqual([{ type: 'token', text: 'Ann' }, text(' ')])
    expect(insert([text('@a b')], 2)).toEqual([{ type: 'token', text: 'Ann' }])
  })

  it('puts a space before an inserted trigger that needs one', () => {
    const insert = (value: TokenFieldValue, position: number) =>
      getTokenFieldTriggerText({ value, position, trigger: '@', triggers: triggers('@') })
    expect(insert([text('ab')], 2)).toBe(' @')
    expect(insert([text('ab '), ann], 4)).toBe('@')
  })
})

describe('what is said', () => {
  const value = [text('a'), ann, bob]

  it('names the token the caret stepped over, or the one it stopped beside', () => {
    expect(getTokenFieldMovedToken(value, at(2), at(1))).toBe(ann)
    expect(getTokenFieldMovedToken(value, at(1), at(2))).toBe(ann)
    expect(getTokenFieldMovedToken(value, null, at(3))).toBe(bob)
    expect(getTokenFieldMovedToken(value, at(3), at(0))).toBeNull()
  })

  it('names a token selected alone', () => {
    expect(getTokenFieldMovedToken(value, at(1), at(1, 2))).toBe(ann)
    expect(getTokenFieldMovedToken(value, at(1), at(1, 3))).toBeNull()
  })

  it('has labels an app can replace or silence', () => {
    const labels = getTokenFieldLabels({ removed: () => '', inserted: undefined })
    expect(labels.token('Ann')).toBe('Ann, token')
    expect(labels.removed('Ann')).toBe('')
    expect(labels.inserted('Ann')).toBe('Ann inserted')
  })
})

describe('the form and the ARIA', () => {
  it('submits the plain text, the string of `getFormValue`, or nothing when empty', () => {
    expect(getTokenFieldFormValue([text('hi '), ann], undefined)).toBe('hi Ann')
    expect(getTokenFieldFormValue([ann], JSON.stringify)).toBe(JSON.stringify([ann]))
    expect(getTokenFieldFormValue([], JSON.stringify)).toBe('')
    expect(getTokenFieldText([])).toBe('')
  })

  const aria = (given: object) =>
    getTokenFieldInputAria({
      multiline: false,
      suggestions: true,
      open: true,
      listId: 'list',
      placeholder: 'To',
      ...given,
    })

  it('is a combobox on one line with suggestions, and a textbox otherwise', () => {
    expect(aria({})).toMatchObject({
      role: 'combobox',
      'aria-expanded': 'true',
      'aria-controls': 'list',
    })
    expect(aria({})['aria-placeholder']).toBeUndefined()
    expect(aria({ multiline: true })).toMatchObject({
      role: 'textbox',
      'aria-multiline': 'true',
      'aria-haspopup': 'listbox',
      'aria-placeholder': 'To',
    })
    const plain = aria({ suggestions: false })
    expect(plain.role).toBe('textbox')
    expect(plain['aria-haspopup']).toBeUndefined()
  })
})
