import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  INLINE_COMPLETION_DEFAULTS,
  canRequestInlineCompletion,
  canShowInlineCompletion,
  createInlineCompletionAcceptDetails,
  fitInlineCompletion,
  getInlineCompletionAnnouncement,
  getInlineCompletionKeyAction,
  getInlineCompletionLabels,
  getInlineCompletionRest,
  getInlineCompletionWord,
  isInlineCompletionTyping,
} from '../src/inline-completion'
import type { InlineCompletionFieldFacts, InlineCompletionKeyInput } from '../src/inline-completion'

const facts = (given: Partial<InlineCompletionFieldFacts> = {}): InlineCompletionFieldFacts => ({
  disabled: false,
  readOnly: false,
  composing: false,
  focused: true,
  popupOpen: false,
  password: false,
  selectionStart: 5,
  selectionEnd: 5,
  length: 5,
  maxLength: -1,
  ...given,
})

const press = (key: string, given: Partial<InlineCompletionKeyInput> = {}) =>
  getInlineCompletionKeyAction({
    key,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    composing: false,
    prevented: false,
    shown: true,
    rtl: false,
    apple: false,
    ...given,
  })

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('INLINE_COMPLETION_DEFAULTS', () => {
  it('asks after 300 ms of no typing from the first character, and announces after a second', () => {
    expect(INLINE_COMPLETION_DEFAULTS).toEqual({ delay: 300, minLength: 1, announceDelay: 1000 })
  })
})

describe('canShowInlineCompletion', () => {
  it('needs the caret at the end of a focused, editable field', () => {
    expect(canShowInlineCompletion(facts())).toBe(true)
  })

  it.each([
    { name: 'a disabled field', given: { disabled: true } },
    { name: 'a read-only field', given: { readOnly: true } },
    { name: 'a composition', given: { composing: true } },
    { name: 'no focus', given: { focused: false } },
    { name: 'an open popup', given: { popupOpen: true } },
    { name: 'a password', given: { password: true } },
    { name: 'a caret before the end', given: { selectionStart: 4, selectionEnd: 4 } },
    { name: 'a selection up to the end', given: { selectionStart: 2 } },
    { name: 'a full field', given: { maxLength: 5 } },
  ])('refuses $name', ({ given }) => {
    expect(canShowInlineCompletion(facts(given))).toBe(false)
  })

  it('takes a field with room under its maximum length', () => {
    expect(canShowInlineCompletion(facts({ maxLength: 6 }))).toBe(true)
  })
})

describe('canRequestInlineCompletion', () => {
  it('needs the minimum length too', () => {
    expect(canRequestInlineCompletion(facts(), 5)).toBe(true)
    expect(canRequestInlineCompletion(facts(), 6)).toBe(false)
    expect(canRequestInlineCompletion(facts({ readOnly: true }), 5)).toBe(false)
  })
})

describe('isInlineCompletionTyping', () => {
  it.each([
    { inputType: 'insertText', isTrusted: true, expected: true },
    { inputType: 'insertText', isTrusted: false, expected: true },
    { inputType: 'insertCompositionText', isTrusted: false, expected: true },
    { inputType: 'insertFromPaste', isTrusted: true, expected: true },
    { inputType: undefined, isTrusted: true, expected: true },
    { inputType: undefined, isTrusted: false, expected: false },
    { inputType: 'insertReplacementText', isTrusted: false, expected: false },
    { inputType: 'deleteContentBackward', isTrusted: true, expected: false },
    { inputType: 'historyUndo', isTrusted: true, expected: false },
    { inputType: 'historyRedo', isTrusted: true, expected: false },
  ])('$inputType, trusted $isTrusted: $expected', ({ inputType, isTrusted, expected }) => {
    expect(isInlineCompletionTyping({ inputType, isTrusted })).toBe(expected)
  })
})

describe('fitInlineCompletion', () => {
  const field = { length: 5, maxLength: -1, multiline: true }

  it('keeps the text of a field without a limit, with its line breaks', () => {
    expect(fitInlineCompletion(' world\r\nagain\rand', field)).toBe(' world\nagain\nand')
  })

  it('keeps the first line in a single-line field', () => {
    expect(fitInlineCompletion(' world\nagain', { ...field, multiline: false })).toBe(' world')
  })

  it('cuts at the maximum length', () => {
    expect(fitInlineCompletion(' world', { ...field, maxLength: 8 })).toBe(' wo')
    expect(fitInlineCompletion(' world', { ...field, maxLength: 5 })).toBe('')
    expect(fitInlineCompletion(' world', { ...field, maxLength: 11 })).toBe(' world')
  })

  it('never cuts inside a character', () => {
    expect(fitInlineCompletion('a\u{1F600}', { ...field, maxLength: 7 })).toBe('a')
    expect(fitInlineCompletion('ae\u0301', { ...field, maxLength: 7 })).toBe('a')
  })

  it.each([6, 7, 8, 9])('never cuts inside a joined emoji, with a maximum of %i', (maxLength) => {
    const suggestion = '\u{1F469}\u200d\u{1F4BB}'
    expect(fitInlineCompletion(suggestion, { ...field, maxLength })).toBe('')
    expect(fitInlineCompletion(suggestion, { ...field, maxLength: 10 })).toBe(suggestion)
    vi.stubGlobal('Intl', {})
    expect(fitInlineCompletion(suggestion, { ...field, maxLength })).toBe('')
  })

  it.each([
    { name: 'spaces', suggestion: '  ', maxLength: -1 },
    { name: 'a line break', suggestion: '\n', maxLength: -1 },
    { name: 'the space that fits', suggestion: ' world', maxLength: 6 },
  ])('reads $name alone as no suggestion', ({ suggestion, maxLength }) => {
    expect(fitInlineCompletion(suggestion, { ...field, maxLength })).toBe('')
  })

  it.each([undefined, null, 4, {}])('reads %s as no suggestion', (value) => {
    expect(fitInlineCompletion(value, field)).toBe('')
  })
})

describe('getInlineCompletionRest', () => {
  it('keeps the rest of a suggestion that is typed', () => {
    expect(getInlineCompletionRest('hel', 'hell', 'lo world')).toBe('o world')
    expect(getInlineCompletionRest('hel', 'hello w', 'lo world')).toBe('orld')
    expect(getInlineCompletionRest('hel', 'hello', 'lo')).toBe('')
  })

  it.each([
    { name: 'another character', value: 'help' },
    { name: 'another case', value: 'helL' },
    { name: 'a deletion', value: 'he' },
    { name: 'no change', value: 'hel' },
    { name: 'text before the end', value: 'lhel' },
    { name: 'more than the suggestion', value: 'hello!' },
  ])('ends for $name', ({ value }) => {
    expect(getInlineCompletionRest('hel', value, 'lo')).toBe(null)
  })

  it('takes a surrogate pair whole', () => {
    expect(getInlineCompletionRest('', '\u{1F600}', '\u{1F600}!')).toBe('!')
    expect(getInlineCompletionRest('', '\u{1F600}', '\u{1F601}!')).toBe(null)
    expect(getInlineCompletionRest('', '\ud83d', '\u{1F600}!')).toBe(null)
  })

  it('compares decomposed text as it is, and keeps a letter with its marks', () => {
    expect(getInlineCompletionRest('caf', 'cafe\u0301', 'e\u0301 au lait')).toBe(' au lait')
    expect(getInlineCompletionRest('caf', 'caf\u00e9', 'e\u0301 au lait')).toBe(null)
    expect(getInlineCompletionRest('caf', 'cafe', 'e\u0301 au lait')).toBe(null)
  })
})

describe('getInlineCompletionWord', () => {
  it.each([
    { suggestion: 'lo world', expected: 'lo' },
    { suggestion: ' world again', expected: ' world' },
    { suggestion: ', then (again)', expected: ', then' },
    { suggestion: '\n\nNext line', expected: '\n\nNext' },
    { suggestion: " don't stop", expected: " don't" },
    { suggestion: '...', expected: '...' },
    { suggestion: '', expected: '' },
  ])('takes $expected of $suggestion', ({ suggestion, expected }) => {
    expect(getInlineCompletionWord(suggestion)).toBe(expected)
  })

  it('advances by word in text without spaces', () => {
    const suggestion = '東京に行きます'
    const word = getInlineCompletionWord(suggestion)
    expect(word).toBe('東京')
    expect(getInlineCompletionWord(suggestion.slice(word.length))).toBe('に')
  })

  it('takes up to the next space where there is no segmenter', () => {
    vi.stubGlobal('Intl', {})
    expect(getInlineCompletionWord(' world, again')).toBe(' world,')
    expect(getInlineCompletionWord('  ')).toBe('  ')
  })
})

describe('getInlineCompletionKeyAction', () => {
  it.each([
    { key: 'Tab', given: {}, expected: 'accept' },
    { key: 'Tab', given: { shiftKey: true }, expected: null },
    { key: 'Tab', given: { ctrlKey: true }, expected: null },
    { key: 'Tab', given: { altKey: true }, expected: null },
    { key: 'ArrowRight', given: {}, expected: 'accept' },
    { key: 'ArrowLeft', given: {}, expected: null },
    { key: 'ArrowRight', given: { rtl: true }, expected: null },
    { key: 'ArrowLeft', given: { rtl: true }, expected: 'accept' },
    { key: 'ArrowRight', given: { shiftKey: true }, expected: null },
    { key: 'ArrowRight', given: { ctrlKey: true }, expected: 'accept-word' },
    { key: 'ArrowRight', given: { metaKey: true }, expected: null },
    { key: 'ArrowRight', given: { metaKey: true, apple: true }, expected: 'accept-word' },
    { key: 'ArrowRight', given: { ctrlKey: true, apple: true }, expected: null },
    { key: 'ArrowLeft', given: { ctrlKey: true, rtl: true }, expected: 'accept-word' },
    { key: 'ArrowRight', given: { ctrlKey: true, shiftKey: true }, expected: null },
    { key: 'Escape', given: {}, expected: 'dismiss' },
    { key: 'Escape', given: { metaKey: true }, expected: null },
    { key: 'Enter', given: {}, expected: null },
    { key: 'l', given: {}, expected: null },
  ] as const)('$key with $given: $expected', ({ key, given, expected }) => {
    expect(press(key, given)).toBe(expected)
  })

  it.each(['Tab', 'ArrowRight', 'Escape'])(
    'leaves %s to the field without a suggestion, while composing and once handled',
    (key) => {
      expect(press(key)).not.toBe(null)
      expect(press(key, { shown: false })).toBe(null)
      expect(press(key, { composing: true })).toBe(null)
      expect(press(key, { prevented: true })).toBe(null)
    },
  )
})

describe('the texts', () => {
  it('fills what the app leaves out', () => {
    expect(getInlineCompletionLabels({ accept: 'Kabul et', keyHint: undefined })).toMatchObject({
      accept: 'Kabul et',
      keyHint: 'Suggestions may appear. Tab accepts.',
      accepted: 'Accepted',
    })
    expect(getInlineCompletionLabels({ keyHint: '' }).keyHint).toBe('')
  })

  it('names the keys with the first suggestion only', () => {
    expect(getInlineCompletionAnnouncement(undefined, ' world', true)).toBe(
      'Suggestion: world. Press Tab to accept, Escape to dismiss.',
    )
    expect(getInlineCompletionAnnouncement(undefined, ' world', false)).toBe('Suggestion: world')
  })

  it('takes a text with a placeholder, and says nothing for an empty one', () => {
    const say = (suggestion: string) =>
      getInlineCompletionAnnouncement({ suggestion }, ' $& world', false)
    expect(say('Next: {suggestion}')).toBe('Next: $& world')
    expect(say('')).toBe('')
    expect(getInlineCompletionAnnouncement(undefined, ' \n', true)).toBe('')
  })
})

describe('createInlineCompletionAcceptDetails', () => {
  it('carries the unit and can be canceled', () => {
    const details = createInlineCompletionAcceptDetails('accept-press', 'word', new Event('click'))
    expect(details).toMatchObject({ reason: 'accept-press', unit: 'word', isCanceled: false })
    details.cancel()
    expect(details.isCanceled).toBe(true)
  })
})
