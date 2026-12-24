import { describe, expect, it } from 'vitest'
import {
  MaskedInputHistory,
  conformMaskedInputText,
  formatMaskedInput,
  formatMaskedInputValue,
  getMaskedInputAutoCapitalize,
  getMaskedInputEdit,
  getMaskedInputGuide,
  getMaskedInputMode,
  getMaskedInputPattern,
  parseMaskedInputMask,
  resolveMaskedInputMask,
} from '../src'
import type { MaskedInputMask, MaskedInputTokens } from '../src'

const PHONE = '(999) 999-9999'
const PLATE_TOKENS: MaskedInputTokens = {
  A: { pattern: /[A-Z]/, transform: (char) => char.toUpperCase() },
}
const ARRAY: MaskedInputMask = [
  '+44 ',
  /\d/,
  /\d/,
  /\d/,
  /\d/,
  ' ',
  /\d/,
  /\d/,
  /\d/,
  /\d/,
  /\d/,
  /\d/,
]

function card(value: string) {
  return /^3[47]/.test(value) ? '9999 999999 99999' : '9999 9999 9999 9999'
}

function stripCountry(text: string) {
  return text.replace(/^\+1\s*/, '')
}

function entry(from: string, to: string) {
  return {
    before: { value: from, selectionStart: from.length, selectionEnd: from.length },
    after: { value: to, selectionStart: to.length, selectionEnd: to.length },
  }
}

function parts(mask: MaskedInputMask, tokens?: MaskedInputTokens) {
  return parseMaskedInputMask(mask, tokens).parts
}

function edit(
  text: string,
  selection: number | [number, number],
  inputType: string,
  data: string | null = null,
  options: { mask?: MaskedInputMask; tokens?: MaskedInputTokens; overwrite?: boolean } = {},
) {
  const [selectionStart, selectionEnd] = Array.isArray(selection)
    ? selection
    : [selection, selection]
  return getMaskedInputEdit({
    text,
    selectionStart,
    selectionEnd,
    inputType,
    data,
    parts: parts(options.mask ?? PHONE, options.tokens),
    overwrite: options.overwrite,
  })!
}

describe('parseMaskedInputMask', () => {
  it('reads 9, a and * as slots and the rest as literals', () => {
    const parsed = parseMaskedInputMask('9a*-')
    expect(parsed.parts.map((part) => part.type)).toEqual(['slot', 'slot', 'slot', 'literal'])
    expect(parsed.slotCount).toBe(3)
  })

  it('makes the character after a backslash a literal, a token key included', () => {
    const parsed = parseMaskedInputMask('\\9 \\x9')
    expect(parsed.parts).toMatchObject([
      { type: 'literal', char: '9' },
      { type: 'literal', char: ' ' },
      { type: 'literal', char: 'x' },
      { type: 'slot' },
    ])
  })

  it('keeps a trailing backslash as a literal backslash', () => {
    expect(parseMaskedInputMask('9\\').parts).toMatchObject([
      { type: 'slot' },
      { type: 'literal', char: '\\' },
    ])
  })

  it('reads an array as literal runs and one-slot RegExps', () => {
    const parsed = parseMaskedInputMask(ARRAY)
    expect(parsed.slotCount).toBe(10)
    expect(parsed.parts.slice(0, 4).map((part) => part.type)).toEqual(Array(4).fill('literal'))
  })

  it('merges tokens over the defaults and removes one set to undefined', () => {
    expect(parseMaskedInputMask('###', { '#': { pattern: /\d/ } }).slotCount).toBe(3)
    expect(parseMaskedInputMask('a9', { a: undefined }).parts[0]).toMatchObject({
      type: 'literal',
      char: 'a',
    })
  })

  it('detects digit-only and upper-casing masks', () => {
    expect(parseMaskedInputMask(PHONE).digitOnly).toBe(true)
    expect(parseMaskedInputMask('AAA-9999', PLATE_TOKENS).upperOnly).toBe(true)
    expect(parseMaskedInputMask('aaa').upperOnly).toBe(false)
  })

  it('reads code points, so an astral literal is one part', () => {
    const parsed = parseMaskedInputMask('😀9')
    expect(parsed.parts).toHaveLength(2)
    expect(parsed.parts[0]).toMatchObject({ type: 'literal', char: '😀' })
  })

  it('warns about an empty mask, a long token key and a flag', () => {
    expect(parseMaskedInputMask('').warnings[0]).toContain('no slot')
    expect(parseMaskedInputMask('---').warnings[0]).toContain('---')
    expect(parseMaskedInputMask('9', { ab: { pattern: /\d/ } }).warnings[0]).toContain('"ab"')
    expect(parseMaskedInputMask('#', { '#': { pattern: /[a-z]/i } }).warnings[0]).toContain('flag')
  })
})

describe('formatMaskedInputValue', () => {
  it('puts the literals between the slot characters', () => {
    expect(formatMaskedInputValue('5551234567', parts(PHONE)).text).toBe('(555) 123-4567')
  })

  it('never appends the literals after the last character', () => {
    expect(formatMaskedInputValue('555', parts(PHONE)).text).toBe('(555')
  })

  it('brings the leading literals with the first character', () => {
    expect(formatMaskedInputValue('5', parts(PHONE)).text).toBe('(5')
  })

  it('formats an empty value as an empty text', () => {
    expect(formatMaskedInputValue('', parts(PHONE)).text).toBe('')
  })

  it('reports completion', () => {
    expect(formatMaskedInputValue('555123456', parts(PHONE)).complete).toBe(false)
    expect(formatMaskedInputValue('5551234567', parts(PHONE)).complete).toBe(true)
  })

  it('gives each slot its offset, the end for an empty slot', () => {
    expect(formatMaskedInputValue('5551', parts(PHONE)).slotOffsets).toEqual([
      1, 2, 3, 6, 7, 7, 7, 7, 7, 7,
    ])
  })
})

describe('conformMaskedInputText', () => {
  it('fills the slots with fitting characters', () => {
    expect(conformMaskedInputText('5551234567', parts(PHONE))).toEqual({
      value: '5551234567',
      rejected: false,
    })
  })

  it('consumes the literals of a formatted text', () => {
    expect(conformMaskedInputText('(555) 123-4567', parts(PHONE))).toEqual({
      value: '5551234567',
      rejected: false,
    })
  })

  it('drops other characters and marks the text rejected', () => {
    expect(conformMaskedInputText('555.123.4567', parts(PHONE))).toEqual({
      value: '5551234567',
      rejected: true,
    })
  })

  it('rejects characters past the last slot', () => {
    expect(conformMaskedInputText('55512345678', parts(PHONE))).toEqual({
      value: '5551234567',
      rejected: true,
    })
  })

  it('passes leading literals of an autofilled text', () => {
    expect(conformMaskedInputText('+1 617', parts('+1 (999) 999-9999')).value).toBe('617')
  })

  it('runs normalizeValue first', () => {
    expect(
      conformMaskedInputText('+1 6172535702', parts(PHONE), { normalizeValue: stripCountry }).value,
    ).toBe('6172535702')
  })

  it('reads full-width digits as ASCII digits', () => {
    expect(conformMaskedInputText('５５５', parts(PHONE)).value).toBe('555')
  })

  it('reads Arabic-Indic digits as ASCII digits', () => {
    expect(conformMaskedInputText('٥٥٥', parts(PHONE)).value).toBe('555')
  })

  it('transforms before testing the pattern', () => {
    expect(conformMaskedInputText('abc1234', parts('AAA-9999', PLATE_TOKENS)).value).toBe('ABC1234')
  })

  it('drops a letter where a digit slot comes in a mixed mask', () => {
    expect(conformMaskedInputText('ab1c', parts('AAA-9999', PLATE_TOKENS))).toEqual({
      value: 'ABC',
      rejected: true,
    })
  })
})

describe('getMaskedInputEdit', () => {
  it('inserts at a collapsed caret and puts the caret after it', () => {
    expect(edit('(555) 13', 7, 'insertText', '2')).toMatchObject({
      value: '555123',
      text: '(555) 123',
      selectionStart: 8,
    })
  })

  it('never puts the caret past a following literal', () => {
    expect(edit('(55', 3, 'insertText', '5')).toMatchObject({ text: '(555', selectionStart: 4 })
  })

  it('rejects an insertion into a full value as a whole', () => {
    expect(edit('(555) 123-4567', 3, 'insertText', '9')).toMatchObject({
      value: '5551234567',
      rejected: true,
      selectionStart: 3,
    })
  })

  it('rejects an insertion whose shifted tail no longer fits', () => {
    const result = edit('AB', 0, 'insertText', '1', { mask: 'AAA-9999', tokens: PLATE_TOKENS })
    expect(result).toMatchObject({ value: 'AB', rejected: true })
  })

  it('replaces the selected slot characters', () => {
    expect(edit('(555) 123-4', [6, 9], 'insertText', '9')).toMatchObject({
      value: '55594',
      text: '(555) 94',
      selectionStart: 7,
    })
  })

  it('consumes a typed literal without moving the caret', () => {
    expect(edit('(555', 4, 'insertText', ')')).toMatchObject({
      value: '555',
      text: '(555',
      selectionStart: 4,
      rejected: false,
    })
  })

  it('rejects a character that fits no slot and gives the attempted text', () => {
    expect(edit('(555', 4, 'insertText', 'a')).toMatchObject({
      value: '555',
      rejected: true,
      attempted: '(555a',
    })
  })

  it('deletes the slot character before the caret, skipping literals', () => {
    expect(edit('(555) 123', 6, 'deleteContentBackward')).toMatchObject({
      value: '55123',
      text: '(551) 23',
      selectionStart: 3,
    })
  })

  it('deletes the slot character after the caret, skipping literals', () => {
    expect(edit('(555) 123', 4, 'deleteContentForward')).toMatchObject({
      value: '55523',
      text: '(555) 23',
    })
  })

  it('removes only the slot characters of a selection', () => {
    expect(edit('(555) 123', [3, 7], 'deleteContentBackward')).toMatchObject({
      value: '5523',
      selectionStart: 3,
    })
  })

  it('removes nothing for a selection of literals and collapses the caret', () => {
    expect(edit('(555) 123', [4, 6], 'deleteContentBackward')).toMatchObject({
      value: '555123',
      selectionStart: 4,
      selectionEnd: 4,
    })
  })

  it('drops a tail character that no longer fits after a deletion', () => {
    const result = edit('ABC-1234', 1, 'deleteContentBackward', null, {
      mask: 'AAA-9999',
      tokens: PLATE_TOKENS,
    })
    expect(result).toMatchObject({ value: 'BC', rejected: false })
  })

  it('deletes a word back to the nearest literal run', () => {
    expect(edit('(555) 123-45', 12, 'deleteWordBackward')).toMatchObject({
      value: '555123',
      text: '(555) 123',
    })
  })

  it('deletes every slot character before the caret for a line deletion', () => {
    expect(edit('(555) 123', 7, 'deleteSoftLineBackward')).toMatchObject({ value: '23' })
  })

  it('empties the text when no slot character remains', () => {
    expect(edit('(5', 2, 'deleteContentBackward')).toMatchObject({ value: '', text: '' })
  })

  it('overwrites the slot character at the caret, and appends at the end', () => {
    const options = { mask: '999 999', overwrite: true }
    expect(edit('123 456', 3, 'insertText', '9', options)).toMatchObject({
      value: '123956',
      selectionStart: 5,
    })
    expect(edit('123 45', 6, 'insertText', '9', options)).toMatchObject({ value: '123459' })
  })
})

describe('getMaskedInputPattern', () => {
  it('gives the raw pattern of the slots', () => {
    expect(getMaskedInputPattern(parts(PHONE))).toBe('(?:\\d){10}')
  })

  it('gives the formatted pattern with the literals', () => {
    expect(getMaskedInputPattern(parts(PHONE), 'formatted')).toBe(
      '\\((?:\\d){3}\\) (?:\\d){3}-(?:\\d){4}',
    )
  })

  it.each([
    { name: 'phone', mask: PHONE as MaskedInputMask },
    { name: 'tel', mask: '+1 (999) 999-9999' as MaskedInputMask },
    { name: 'card', mask: '9999 999999 99999' as MaskedInputMask },
    { name: 'expiry', mask: '99/99' as MaskedInputMask },
    { name: 'array', mask: ARRAY },
    { name: 'syntax', mask: '9.9\\*9+9?9^9$9|9[9]9{9}9/' as MaskedInputMask },
  ])('compiles every literal of $name with the v flag', ({ mask }) => {
    const pattern = getMaskedInputPattern(parts(mask), 'formatted')!
    expect(() => new RegExp(`^(?:${pattern})$`, 'v')).not.toThrow()
    expect(
      new RegExp(`^(?:${pattern})$`, 'v').test(
        formatMaskedInputValue('1'.repeat(20), parts(mask)).text,
      ),
    ).toBe(true)
  })

  it('follows the mask a function returns for the current value', () => {
    expect(getMaskedInputPattern(resolveMaskedInputMask(card, undefined, '37').parts)).toBe(
      '(?:\\d){15}',
    )
    expect(getMaskedInputPattern(resolveMaskedInputMask(card, undefined, '41').parts)).toBe(
      '(?:\\d){16}',
    )
    expect(formatMaskedInput('378282246310005', card)).toBe('3782 822463 10005')
  })

  it('gives no pattern when a token has another flag', () => {
    expect(getMaskedInputPattern(parts('#', { '#': { pattern: /[a-z]/i } }))).toBeUndefined()
  })

  it('matches nothing incomplete and leaves the empty value to required', () => {
    const regexp = new RegExp(`^(?:${getMaskedInputPattern(parts(PHONE))})$`, 'v')
    expect(regexp.test('555')).toBe(false)
    expect(regexp.test('5551234567')).toBe(true)
    expect(regexp.test('')).toBe(false)
  })
})

describe('keyboard hints', () => {
  it('is numeric when every slot is a digit slot, literals aside', () => {
    expect(getMaskedInputMode(parts(PHONE))).toBe('numeric')
    expect(getMaskedInputMode(parts('AB-9999', { A: undefined, B: undefined }))).toBe('numeric')
  })

  it('is text when a slot takes letters', () => {
    expect(getMaskedInputMode(parts('AAA-9999', PLATE_TOKENS))).toBe('text')
    expect(getMaskedInputMode(parts('#', { '#': { pattern: /[A-F0-9]/ } }))).toBe('text')
  })

  it('capitalizes characters when every letter slot upper-cases', () => {
    expect(getMaskedInputAutoCapitalize(parts('AAA-9999', PLATE_TOKENS))).toBe('characters')
  })

  it('leaves capitalization off otherwise', () => {
    expect(getMaskedInputAutoCapitalize(parts('aaa'))).toBe('off')
    expect(getMaskedInputAutoCapitalize(parts(PHONE))).toBe('off')
  })
})

describe('getMaskedInputGuide', () => {
  it('draws the whole template for an empty value', () => {
    expect(getMaskedInputGuide('', parts(PHONE), '_')).toEqual({
      typed: '',
      remaining: '(___) ___-____',
    })
  })

  it('splits the template after the typed text', () => {
    expect(getMaskedInputGuide('555', parts(PHONE), '#')).toEqual({
      typed: '(555',
      remaining: ') ###-####',
    })
  })

  it('mirrors the raw text without literals', () => {
    expect(getMaskedInputGuide('555', parts(PHONE), '_', true)).toEqual({
      typed: '555',
      remaining: '_______',
    })
  })
})

describe('MaskedInputHistory', () => {
  it('pushes entries', () => {
    const history = new MaskedInputHistory()
    history.push(entry('', '5'))
    expect(history.size).toBe(1)
    expect(history.peekUndo()).toEqual(entry('', '5'))
  })

  it('undoes to the entry before', () => {
    const history = new MaskedInputHistory()
    history.push(entry('', '5'))
    history.push(entry('5', '55'))
    expect(history.undo()?.before.value).toBe('5')
    expect(history.undo()?.before.value).toBe('')
    expect(history.undo()).toBeNull()
  })

  it('redoes what was undone', () => {
    const history = new MaskedInputHistory()
    history.push(entry('', '5'))
    history.undo()
    expect(history.redo()?.after.value).toBe('5')
    expect(history.redo()).toBeNull()
  })

  it('keeps 100 entries', () => {
    const history = new MaskedInputHistory()
    for (let index = 0; index < 101; index += 1) {
      history.push(entry(String(index), String(index + 1)))
    }
    expect(history.size).toBe(100)
    let last = null
    while (history.peekUndo()) {
      last = history.undo()
    }
    expect(last?.before.value).toBe('1')
  })

  it('restores the entries and the position of the last save, unless it was cleared', () => {
    const history = new MaskedInputHistory()
    history.push(entry('', '5'))
    history.push(entry('5', '55'))
    history.undo()
    history.save()
    history.undo()
    history.push(entry('', '6'))
    history.restore()
    expect(history.peekUndo()).toEqual(entry('', '5'))
    expect(history.peekRedo()).toEqual(entry('5', '55'))

    history.save()
    history.clear()
    history.restore()
    expect(history.size).toBe(0)
  })

  it('drops the redo entries on a new edit', () => {
    const history = new MaskedInputHistory()
    history.push(entry('', '5'))
    history.undo()
    history.push(entry('', '6'))
    expect(history.peekRedo()).toBeNull()
    expect(history.size).toBe(1)
  })
})
