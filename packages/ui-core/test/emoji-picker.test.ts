import { describe, expect, it } from 'vitest'
import {
  DEFAULT_EMOJI_PICKER_LABELS,
  EMOJI_PICKER_RECENT_GROUP,
  EMOJI_PICKER_RESULTS_GROUP,
  addRecent,
  applySkinTone,
  getEmojiPickerCategories,
  getEmojiPickerCellAriaProps,
  getEmojiPickerGridAriaProps,
  getEmojiPickerKeyMove,
  getEmojiPickerLabels,
  getEmojiPickerModel,
  getEmojiPickerRowAriaProps,
  getEmojiPickerRowOffset,
  getEmojiPickerStatusText,
  getEmojiPickerTarget,
  getEmojiPickerWindow,
  getEmojiValue,
  isEmojiPickerPrintableKey,
  isEmojiSupported,
  searchEmoji,
} from '../src/emoji-picker'
import { createLargeEmojiFixture, emojiFixture } from './emoji-picker-fixture'

const none = { shiftKey: false, ctrlKey: false, metaKey: false, altKey: false }
const names = (entries: { name: string }[]) => entries.map((entry) => entry.name)

describe('searchEmoji', () => {
  it('matches every word in the name, the tags or the shortcodes', () => {
    expect(names(searchEmoji(emojiFixture, 'smile tear'))).toEqual(['smiling face with tear'])
    expect(names(searchEmoji(emojiFixture, ':grinning:'))).toEqual(['grinning face'])
    expect(names(searchEmoji(emojiFixture, 'coffee'))).toEqual(['hot beverage'])
  })

  it('folds case and marks, so "turkiye" finds a name written with a dot or a diaeresis', () => {
    expect(names(searchEmoji(emojiFixture, 'TÜRKIYE'))).toEqual(['flag: Türkiye'])
    expect(names(searchEmoji(emojiFixture, 'turkiye'))).toEqual(['flag: Türkiye'])
  })

  it('keeps the data order and returns everything for an empty query', () => {
    expect(searchEmoji(emojiFixture, '   ')).toHaveLength(emojiFixture.emojis.length)
    const found = searchEmoji(emojiFixture, 'smile')
    const order = emojiFixture.emojis.filter((entry) => found.includes(entry))
    expect(found).toEqual(order)
  })

  it('finds custom emoji by name and tags', () => {
    expect(searchEmoji(emojiFixture, 'bird')[0]!.id).toBe('party-parrot')
  })

  it('matches the start of a word, not any substring', () => {
    const entry = (name: string, tags: string[] = [], shortcodes: string[] = []) => ({
      emoji: name,
      name,
      tags,
      shortcodes,
      group: 'objects',
      version: 1,
    })
    const data = {
      locale: 'en',
      emojis: [
        entry('cat face', ['pet']),
        entry('telephone', ['communication', 'location pin']),
        entry('books', ['education']),
        entry('grinning face', [], [':grinning:']),
        entry('t-shirt'),
      ],
    }
    expect(names(searchEmoji(data, 'cat'))).toEqual(['cat face'])
    expect(names(searchEmoji(data, 'cation'))).toEqual([])
    expect(names(searchEmoji(data, 'comm'))).toEqual(['telephone'])
    expect(names(searchEmoji(data, 'pin cat'))).toEqual([])
    expect(names(searchEmoji(data, 'grin'))).toEqual(['grinning face'])
    expect(names(searchEmoji(data, 'shirt'))).toEqual(['t-shirt'])
  })

  it('keeps substring matching for a query written in a script without spaces', () => {
    const entry = (name: string, tags: string[]) => ({
      emoji: name,
      name,
      tags,
      group: 'people',
      version: 1,
    })
    const data = {
      locale: 'ja',
      emojis: [entry('にっこり笑う顔', []), entry('猫の顔', []), entry('ใบหน้ายิ้ม', ['ยิ้ม'])],
    }
    expect(names(searchEmoji(data, '笑う'))).toEqual(['にっこり笑う顔'])
    expect(names(searchEmoji(data, 'の顔'))).toEqual(['猫の顔'])
    expect(names(searchEmoji(data, 'หน้า'))).toEqual(['ใบหน้ายิ้ม'])
  })

  it('lets a filter replace the match', () => {
    const found = searchEmoji(emojiFixture, 'zzz', { filter: (entry) => entry.group === 'flags' })
    expect(found).toHaveLength(4)
  })
})

describe('applySkinTone', () => {
  const wave = emojiFixture.emojis.find((entry) => entry.name === 'waving hand')!
  const grin = emojiFixture.emojis.find((entry) => entry.name === 'grinning face')!

  it('uses the variant of the tone', () => {
    expect(applySkinTone(wave, 'dark')).toBe('👋🏿')
    expect(applySkinTone(wave, 'medium-light')).toBe('👋🏼')
  })

  it('keeps the glyph for none and for emoji without variants', () => {
    expect(applySkinTone(wave, 'none')).toBe('👋')
    expect(applySkinTone(grin, 'dark')).toBe('😀')
  })

  it('gives a custom emoji no glyph', () => {
    const custom = emojiFixture.emojis.find((entry) => entry.src)!
    expect(applySkinTone(custom, 'dark')).toBe('')
    expect(getEmojiValue(custom)).toBe('party-parrot')
  })
})

describe('version and flags', () => {
  const melting = emojiFixture.emojis.find((entry) => entry.name === 'melting face')!
  const flag = emojiFixture.emojis.find((entry) => entry.group === 'flags')!
  const custom = emojiFixture.emojis.find((entry) => entry.src)!

  it('hides an emoji above the supported version', () => {
    expect(isEmojiSupported(melting, { version: 13, flags: true })).toBe(false)
    expect(isEmojiSupported(melting, { version: 14, flags: true })).toBe(true)
    expect(isEmojiSupported(melting, { version: null, flags: true })).toBe(true)
  })

  it('hides flags when they are not drawn and never hides a custom emoji', () => {
    expect(isEmojiSupported(flag, { version: null, flags: false })).toBe(false)
    expect(isEmojiSupported(custom, { version: 1, flags: false })).toBe(true)
  })

  it('leaves them out of the model: no row and no count', () => {
    const model = getEmojiPickerModel({
      data: emojiFixture,
      columns: 8,
      support: { version: 13, flags: false },
    })
    expect(model.cells.some((cell) => cell.name === 'melting face')).toBe(false)
    expect(model.groups.some((group) => group.id === 'flags')).toBe(false)
    expect(getEmojiPickerCategories({ data: emojiFixture, columns: 8, support: { version: 13, flags: false } }).map((category) => category.id)).toEqual(['smileys', 'people', 'food', 'custom'])
  })
})

describe('addRecent', () => {
  it('moves to the front, removes the duplicate and cuts to the limit', () => {
    expect(addRecent(['a', 'b', 'c'], 'c', 3)).toEqual(['c', 'a', 'b'])
    expect(addRecent(['a', 'b', 'c'], 'd', 3)).toEqual(['d', 'a', 'b'])
    expect(addRecent([], 'a', 0)).toEqual([])
  })

  it('does not change the list it is given', () => {
    const list = ['a', 'b']
    addRecent(list, 'b', 5)
    expect(list).toEqual(['a', 'b'])
  })
})

describe('getEmojiPickerModel', () => {
  it('lists the groups in data order with their rows and one-based ARIA indices across groups', () => {
    const model = getEmojiPickerModel({ data: emojiFixture, columns: 5 })
    expect(model.groups.map((group) => group.id)).toEqual(['smileys', 'people', 'food', 'flags', 'custom'])
    expect(model.groups[0]!.rows.map((row) => row.cells.length)).toEqual([5, 5, 2])
    expect(model.groups[1]!.rows[0]!.index).toBe(3)
    expect(getEmojiPickerRowAriaProps(model.groups[1]!.rows[0]!)['aria-rowindex']).toBe('4')
    const cell = model.groups[1]!.rows[0]!.cells[2]!
    const aria = getEmojiPickerCellAriaProps({ cell, selectable: false, selected: false, locale: 'en' })
    expect(aria['aria-colindex']).toBe('3')
    expect(aria['aria-label']).toBe(cell.name)
    expect(aria['aria-selected']).toBeUndefined()
    expect(getEmojiPickerGridAriaProps({ rowCount: model.rows.length, columns: 5 })).toEqual({
      role: 'grid',
      'aria-rowcount': String(model.rows.length),
      'aria-colcount': '5',
    })
  })

  it('marks every cell selected or not when the picker is selectable', () => {
    const model = getEmojiPickerModel({ data: emojiFixture, columns: 5 })
    const cell = model.cells[0]!
    expect(getEmojiPickerCellAriaProps({ cell, selectable: true, selected: false, locale: 'en' })['aria-selected']).toBe('false')
    expect(getEmojiPickerCellAriaProps({ cell, selectable: true, selected: true, locale: 'en' })['aria-selected']).toBe('true')
  })

  it('applies the skin tone to the cells with variants only', () => {
    const model = getEmojiPickerModel({ data: emojiFixture, columns: 8, skinTone: 'dark' })
    expect(model.cells.find((cell) => cell.name === 'thumbs up')!.emoji).toBe('👍🏿')
    expect(model.cells.find((cell) => cell.name === 'pizza')!.emoji).toBe('🍕')
  })

  it('shows one result group in place of the groups while a query is active', () => {
    const model = getEmojiPickerModel({ data: emojiFixture, columns: 4, search: 'smile' })
    expect(model.groups.map((group) => group.id)).toEqual([EMOJI_PICKER_RESULTS_GROUP])
    expect(model.groups[0]!.label).toBe(DEFAULT_EMOJI_PICKER_LABELS.searchResults)
    expect(model.cells.every((cell) => /smil/.test(`${cell.name} ${cell.entry.tags}`))).toBe(true)
    expect(getEmojiPickerModel({ data: emojiFixture, columns: 4, search: 'qqqq' }).cells).toHaveLength(0)
  })

  it('limits and orders the groups with `groups`', () => {
    const model = getEmojiPickerModel({ data: emojiFixture, columns: 8, groups: ['food', 'smileys', 'nope'] })
    expect(model.groups.map((group) => group.id)).toEqual(['food', 'smileys'])
  })

  it('puts a recent group first, without a query, from the values it can find', () => {
    const model = getEmojiPickerModel({
      data: emojiFixture,
      columns: 8,
      recent: ['🍕', 'party-parrot', 'unknown'],
    })
    expect(model.groups[0]!.id).toBe(EMOJI_PICKER_RECENT_GROUP)
    expect(names(model.groups[0]!.rows[0]!.cells.map((cell) => cell.entry))).toEqual(['pizza', 'party parrot'])
    const searching = getEmojiPickerModel({ data: emojiFixture, columns: 8, recent: ['🍕'], search: 'pizza' })
    expect(searching.groups.map((group) => group.id)).toEqual([EMOJI_PICKER_RESULTS_GROUP])
  })

  it('keys the cell of a recent emoji apart from the one in its own group', () => {
    const model = getEmojiPickerModel({ data: emojiFixture, columns: 8, recent: ['🍕'] })
    const keys = model.cells.map((cell) => cell.key)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('renders a custom emoji as a cell without a glyph', () => {
    const model = getEmojiPickerModel({ data: emojiFixture, columns: 8 })
    const custom = model.cells.find((cell) => cell.custom)!
    expect(custom.emoji).toBe('')
    expect(custom.group).toBe('custom')
  })
})

describe('keys', () => {
  const model = getEmojiPickerModel({ data: createLargeEmojiFixture(1, 20), columns: 8 })
  const target = (move: Parameters<typeof getEmojiPickerTarget>[0]['move'], from: number, pageRows?: number) =>
    getEmojiPickerTarget({ move, from, model, pageRows })

  it('reads the keys of a grid and swaps Left and Right in right-to-left', () => {
    expect(getEmojiPickerKeyMove({ key: 'ArrowRight', modifiers: none, direction: 'ltr' })).toBe('next')
    expect(getEmojiPickerKeyMove({ key: 'ArrowRight', modifiers: none, direction: 'rtl' })).toBe('previous')
    expect(getEmojiPickerKeyMove({ key: 'Home', modifiers: none, direction: 'ltr' })).toBe('lineStart')
    expect(getEmojiPickerKeyMove({ key: 'End', modifiers: { ...none, ctrlKey: true }, direction: 'ltr' })).toBe('last')
    expect(getEmojiPickerKeyMove({ key: 'a', modifiers: none, direction: 'ltr' })).toBeNull()
  })

  it('moves along the row and wraps to the next and previous row', () => {
    expect(target('next', 7)).toBe(8)
    expect(target('previous', 8)).toBe(7)
    expect(target('previous', 0)).toBeNull()
    expect(target('next', 19)).toBeNull()
  })

  it('moves a row and keeps the column, clamped to the last cell of a short row', () => {
    expect(target('down', 3)).toBe(11)
    expect(target('down', 14)).toBe(19)
    expect(target('up', 19)).toBe(11)
    expect(target('down', 17)).toBeNull()
  })

  it('goes to the search from the first row', () => {
    expect(target('up', 3)).toBe('search')
  })

  it('goes to the line and grid ends and by page', () => {
    expect(target('lineStart', 10)).toBe(8)
    expect(target('lineEnd', 10)).toBe(15)
    expect(target('lineEnd', 17)).toBe(19)
    expect(target('first', 10)).toBe(0)
    expect(target('last', 3)).toBe(19)
    expect(target('pageDown', 1, 2)).toBe(17)
    expect(target('pageDown', 3, 5)).toBe(19)
    expect(target('pageUp', 19, 1)).toBe(11)
  })

  it('enters at the first cell when none holds the tab stop', () => {
    expect(target('down', -1)).toBe(0)
  })

  it('treats a single character other than Space as typing', () => {
    expect(isEmojiPickerPrintableKey('a', none)).toBe(true)
    expect(isEmojiPickerPrintableKey('😀', none)).toBe(true)
    expect(isEmojiPickerPrintableKey(' ', none)).toBe(false)
    expect(isEmojiPickerPrintableKey('Enter', none)).toBe(false)
    expect(isEmojiPickerPrintableKey('a', { ctrlKey: true, metaKey: false, altKey: false })).toBe(false)
  })
})

describe('getEmojiPickerWindow', () => {
  const model = getEmojiPickerModel({ data: createLargeEmojiFixture(4, 400), columns: 8 })
  const heights = { rowHeight: 30, labelHeight: 20 }

  it('renders the rows near the offset with their label and the space of the rest', () => {
    const window = getEmojiPickerWindow({ model, offset: 0, viewport: 300, ...heights })
    const rows = window.groups.flatMap((group) => group.rows)
    expect(rows.length).toBeLessThan(model.rows.length)
    expect(rows[0]!.index).toBe(0)
    expect(window.before).toBe(0)
    expect(window.total).toBe(4 * (20 + 50 * 30))
    expect(window.after).toBeGreaterThan(0)
  })

  it('moves the window with the offset and keeps the label of a group it is inside of', () => {
    const window = getEmojiPickerWindow({ model, offset: 1800, viewport: 300, ...heights })
    expect(window.groups[0]!.id).toBe('group-1')
    expect(window.groups[0]!.rows[0]!.index).toBeGreaterThan(50)
    expect(window.groups[0]!.rows[0]!.before).toBeGreaterThan(0)
  })

  it('keeps a row alive that is far from the window', () => {
    const window = getEmojiPickerWindow({ model, offset: 0, viewport: 300, ...heights, keepRow: 120 })
    expect(window.groups.flatMap((group) => group.rows).some((row) => row.index === 120)).toBe(true)
  })

  it('places the rows of the window where they are when a kept row is groups away', () => {
    const offset = getEmojiPickerRowOffset(model, 160, heights.rowHeight, heights.labelHeight)
    const window = getEmojiPickerWindow({ model, offset, viewport: 300, ...heights, keepRow: 0 })
    let top = window.before
    const placed: [number, number][] = []
    for (const group of window.groups) {
      top += heights.labelHeight
      for (const row of group.rows) {
        top += row.before ?? 0
        placed.push([row.index, top])
        top += heights.rowHeight + (row.after ?? 0)
      }
    }
    expect(placed.map(([index]) => index)).toContain(160)
    for (const [index, at] of placed) {
      expect(at).toBe(getEmojiPickerRowOffset(model, index, heights.rowHeight, heights.labelHeight))
    }
    expect(top + window.after).toBe(window.total)
  })
})

describe('labels and status', () => {
  it('merges the texts, the nested skin tones included', () => {
    const labels = getEmojiPickerLabels({ search: 'Ara', skinTones: { dark: 'Koyu' } })
    expect(labels.search).toBe('Ara')
    expect(labels.skinTones.dark).toBe('Koyu')
    expect(labels.skinTones.light).toBe(DEFAULT_EMOJI_PICKER_LABELS.skinTones.light)
    expect(getEmojiPickerLabels({ search: undefined }).search).toBe(DEFAULT_EMOJI_PICKER_LABELS.search)
  })

  it('says how many emoji a search found, or that none, and nothing before a search', () => {
    const labels = getEmojiPickerLabels(undefined)
    const status = (count: number, searching = true, load: 'ready' | 'loading' | 'error' = 'ready') =>
      getEmojiPickerStatusText({ status: load, searching, count, labels })
    expect(status(3)).toBe('3 emoji found')
    expect(status(0)).toBe('No emoji found')
    expect(status(3, false)).toBe('')
    expect(status(3, true, 'loading')).toBe('')
    expect(status(0, false, 'error')).toBe(labels.loadFailed)
  })
})
