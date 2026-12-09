import { describe, expect, it } from 'vitest'
import * as core from '../src/index'

const api = core as Record<string, any>
const built = api.matchesHotkey != null

interface EventInit {
  key: string
  code?: string
  ctrlKey?: boolean
  altKey?: boolean
  shiftKey?: boolean
  metaKey?: boolean
  isComposing?: boolean
  keyCode?: number
  altGraph?: boolean
}

function event(init: EventInit) {
  const { altGraph, ...rest } = init
  return {
    code: '',
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    metaKey: false,
    isComposing: false,
    keyCode: 0,
    ...rest,
    getModifierState: (name: string) => name === 'AltGraph' && altGraph === true,
  }
}

describe.skipIf(!built)('isValidHotkey', () => {
  it.each([
    'K',
    'k',
    'Mod+K',
    'Mod+k',
    'Shift+Mod+P',
    'Control+Alt+Shift+Meta+K',
    '7',
    'Shift+2',
    'Shift+K',
    '?',
    '/',
    ',',
    '[',
    'é',
    'Plus',
    'Control+Plus',
    'Space',
    'Shift+Space',
    'Enter',
    'Escape',
    'ArrowUp',
    'F1',
    'F24',
    'Delete',
    'PageDown',
    'Control+?',
    'Alt+ArrowUp Alt+K',
    'Control+K Meta+K',
  ])('accepts %s', (hotkey) => {
    expect(api.isValidHotkey(hotkey)).toBe(true)
  })

  it.each([
    { name: 'an empty string', hotkey: '' },
    { name: 'a space', hotkey: ' ' },
    { name: 'Ctrl', hotkey: 'Ctrl+K' },
    { name: 'Cmd', hotkey: 'Cmd+K' },
    { name: 'Option', hotkey: 'Option+K' },
    { name: 'a lowercase mod', hotkey: 'mod+K' },
    { name: 'a lowercase control', hotkey: 'control+K' },
    { name: 'AltGraph', hotkey: 'AltGraph+K' },
    { name: 'a modifier twice', hotkey: 'Control+Control+K' },
    { name: 'Mod twice', hotkey: 'Mod+Mod+K' },
    { name: 'no key', hotkey: 'Control+' },
    { name: 'a modifier as the key', hotkey: 'Control+Shift' },
    { name: 'a lone modifier', hotkey: 'Shift' },
    { name: 'two keys', hotkey: 'K+L' },
    { name: 'a wrongly cased named key', hotkey: 'enter' },
    { name: 'Tab', hotkey: 'Tab' },
    { name: 'Tab with a modifier', hotkey: 'Shift+Tab' },
    { name: 'Dead', hotkey: 'Dead' },
    { name: 'Process', hotkey: 'Process' },
    { name: 'Unidentified', hotkey: 'Unidentified' },
    { name: 'Shift with a slash', hotkey: 'Shift+/' },
    { name: 'Shift with a question mark', hotkey: 'Shift+?' },
    { name: 'an invalid alternative after a valid one', hotkey: 'Control+K Ctrl+L' },
    { name: 'an invalid alternative before a valid one', hotkey: 'Ctrl+K Control+L' },
  ])('refuses $name', ({ hotkey }) => {
    expect(api.isValidHotkey(hotkey)).toBe(false)
  })
})

describe.skipIf(!built)('matchesHotkey', () => {
  it.each([
    { name: 'Control on other platforms', apple: false, flags: { ctrlKey: true } },
    { name: 'Meta on Apple platforms', apple: true, flags: { metaKey: true } },
  ])('resolves Mod to $name', ({ apple, flags }) => {
    expect(api.matchesHotkey(event({ key: 'k', ...flags }), 'Mod+K', { apple })).toBe(true)
  })

  it.each([
    { name: 'Meta elsewhere', apple: false, flags: { metaKey: true } },
    { name: 'Control on Apple', apple: true, flags: { ctrlKey: true } },
    {
      name: 'Control and Meta together elsewhere',
      apple: false,
      flags: { ctrlKey: true, metaKey: true },
    },
    {
      name: 'Control and Meta together on Apple',
      apple: true,
      flags: { ctrlKey: true, metaKey: true },
    },
  ])('does not match Mod+K with $name', ({ apple, flags }) => {
    expect(api.matchesHotkey(event({ key: 'k', ...flags }), 'Mod+K', { apple })).toBe(false)
  })

  it.each([
    { name: 'K with Control down', hotkey: 'K', init: { key: 'k', ctrlKey: true } },
    { name: 'K with Alt down', hotkey: 'K', init: { key: 'k', altKey: true } },
    { name: 'K with Meta down', hotkey: 'K', init: { key: 'k', metaKey: true } },
    {
      name: 'Control+K with Alt also down',
      hotkey: 'Control+K',
      init: { key: 'k', ctrlKey: true, altKey: true },
    },
    { name: 'Control+K with nothing down', hotkey: 'Control+K', init: { key: 'k' } },
    {
      name: 'Control+K with Shift also down',
      hotkey: 'Control+K',
      init: { key: 'K', ctrlKey: true, shiftKey: true },
    },
    {
      name: 'ArrowUp with Shift down',
      hotkey: 'ArrowUp',
      init: { key: 'ArrowUp', shiftKey: true },
    },
    { name: 'Shift+ArrowUp without Shift', hotkey: 'Shift+ArrowUp', init: { key: 'ArrowUp' } },
    { name: 'a question mark with Control down', hotkey: '?', init: { key: '?', ctrlKey: true } },
  ])('does not match $name', ({ hotkey, init }) => {
    expect(api.matchesHotkey(event(init), hotkey, { apple: false })).toBe(false)
  })

  it.each([
    { name: 'a plain letter', hotkey: 'K', init: { key: 'k', code: 'KeyK' } },
    { name: 'a lowercase letter in the string', hotkey: 'k', init: { key: 'k', code: 'KeyK' } },
    { name: 'the uppercase key of Caps Lock', hotkey: 'K', init: { key: 'K', code: 'KeyK' } },
    {
      name: 'Shift+K with Shift down',
      hotkey: 'Shift+K',
      init: { key: 'K', code: 'KeyK', shiftKey: true },
    },
    {
      name: 'Control+Alt+K',
      hotkey: 'Control+Alt+K',
      init: { key: 'k', ctrlKey: true, altKey: true },
    },
    {
      name: 'Alt and Meta together',
      hotkey: 'Alt+Meta+K',
      init: { key: 'k', altKey: true, metaKey: true },
    },
    { name: 'a Russian layout by the position', hotkey: 'K', init: { key: 'л', code: 'KeyK' } },
    { name: 'a Greek layout by the position', hotkey: 'K', init: { key: 'κ', code: 'KeyK' } },
    {
      name: 'macOS Option by the position',
      hotkey: 'Alt+K',
      init: { key: '˚', code: 'KeyK', altKey: true },
    },
    {
      name: 'a macOS dead key by the position',
      hotkey: 'Alt+E',
      init: { key: 'Dead', code: 'KeyE', altKey: true },
    },
    { name: 'Dvorak by the character', hotkey: 'T', init: { key: 't', code: 'KeyK' } },
    { name: 'a digit', hotkey: '2', init: { key: '2', code: 'Digit2' } },
    {
      name: 'AZERTY digits by the position',
      hotkey: 'Control+2',
      init: { key: 'é', code: 'Digit2', ctrlKey: true },
    },
    {
      name: 'Shift+2 on AZERTY',
      hotkey: 'Shift+2',
      init: { key: '2', code: 'Digit2', shiftKey: true },
    },
    {
      name: 'Shift+2 on a US layout, where the key types @',
      hotkey: 'Shift+2',
      init: { key: '@', code: 'Digit2', shiftKey: true },
    },
    {
      name: 'a question mark with Shift',
      hotkey: '?',
      init: { key: '?', code: 'Slash', shiftKey: true },
    },
    { name: 'a question mark without Shift', hotkey: '?', init: { key: '?', code: 'Slash' } },
    {
      name: 'Control and a plus sign',
      hotkey: 'Control+Plus',
      init: { key: '+', code: 'Equal', ctrlKey: true, shiftKey: true },
    },
    { name: 'a comma', hotkey: ',', init: { key: ',', code: 'Comma' } },
    {
      name: 'a character with no key of its own in US',
      hotkey: 'é',
      init: { key: 'é', code: 'Digit2' },
    },
    { name: 'Space', hotkey: 'Space', init: { key: ' ', code: 'Space' } },
    {
      name: 'Shift+Space',
      hotkey: 'Shift+Space',
      init: { key: ' ', code: 'Space', shiftKey: true },
    },
    { name: 'Escape', hotkey: 'Escape', init: { key: 'Escape', code: 'Escape' } },
    { name: 'F2', hotkey: 'F2', init: { key: 'F2', code: 'F2' } },
    {
      name: 'the second alternative',
      hotkey: 'Alt+ArrowUp Alt+K',
      init: { key: 'k', altKey: true },
    },
    {
      name: 'an AltGr character',
      hotkey: '€',
      init: { key: '€', code: 'KeyE', ctrlKey: true, altKey: true, altGraph: true },
    },
    {
      name: 'an AltGr at sign',
      hotkey: '@',
      init: { key: '@', code: 'KeyQ', ctrlKey: true, altKey: true, altGraph: true },
    },
  ])('matches $name', ({ hotkey, init }) => {
    expect(api.matchesHotkey(event(init), hotkey, { apple: false })).toBe(true)
  })

  it.each([
    {
      name: 'K on Dvorak, where the key labelled T is in the K position',
      hotkey: 'K',
      init: { key: 't', code: 'KeyK' },
    },
    { name: 'Shift+K with Caps Lock alone', hotkey: 'Shift+K', init: { key: 'K', code: 'KeyK' } },
    { name: 'K with Shift down', hotkey: 'K', init: { key: 'K', code: 'KeyK', shiftKey: true } },
    {
      name: 'a slash by the position on another layout',
      hotkey: '/',
      init: { key: 'é', code: 'Slash' },
    },
    {
      name: 'E for AltGr+E',
      hotkey: 'E',
      init: { key: '€', code: 'KeyE', ctrlKey: true, altKey: true, altGraph: true },
    },
    {
      name: 'Control+Alt+E for AltGr+E',
      hotkey: 'Control+Alt+E',
      init: { key: '€', code: 'KeyE', ctrlKey: true, altKey: true, altGraph: true },
    },
    {
      name: 'Q for AltGr+Q',
      hotkey: 'Q',
      init: { key: '@', code: 'KeyQ', ctrlKey: true, altKey: true, altGraph: true },
    },
    {
      name: 'Control+Alt+Q for AltGr+Q',
      hotkey: 'Control+Alt+Q',
      init: { key: '@', code: 'KeyQ', ctrlKey: true, altKey: true, altGraph: true },
    },
    {
      name: 'a letter by the position under AltGr',
      hotkey: 'Alt+K',
      init: { key: 'Dead', code: 'KeyK', ctrlKey: true, altKey: true, altGraph: true },
    },
  ])('does not match $name', ({ hotkey, init }) => {
    expect(api.matchesHotkey(event(init), hotkey, { apple: false })).toBe(false)
  })

  it.each([
    { name: 'isComposing', init: { isComposing: true } },
    { name: 'keyCode 229', init: { keyCode: 229 } },
    { name: 'the Process key', init: { key: 'Process' } },
  ])('matches nothing with $name and matches the same key without it', ({ init }) => {
    const base = { key: 'k', code: 'KeyK', ctrlKey: true }

    expect(api.matchesHotkey(event(base), 'Control+K', { apple: false })).toBe(true)
    expect(api.matchesHotkey(event({ ...base, ...init }), 'Control+K', { apple: false })).toBe(
      false,
    )
  })

  it('returns false for an invalid hotkey', () => {
    expect(api.matchesHotkey(event({ key: 'k', ctrlKey: true }), 'Ctrl+K', { apple: false })).toBe(
      false,
    )
  })
})

describe.skipIf(!built)('getHotkeyKeys', () => {
  it.each([
    { hotkey: 'Mod+K', apple: true, expected: [['Meta', 'K']] },
    { hotkey: 'Mod+K', apple: false, expected: [['Control', 'K']] },
    { hotkey: 'Shift+Mod+P', apple: true, expected: [['Shift', 'Meta', 'P']] },
    { hotkey: 'Shift+Mod+P', apple: false, expected: [['Control', 'Shift', 'P']] },
    {
      hotkey: 'Meta+Shift+Alt+Control+K',
      apple: false,
      expected: [['Control', 'Alt', 'Shift', 'Meta', 'K']],
    },
    { hotkey: '?', apple: true, expected: [['?']] },
    { hotkey: '?', apple: false, expected: [['?']] },
    { hotkey: 'Control+Plus', apple: false, expected: [['Control', 'Plus']] },
    { hotkey: 'Control+Space', apple: false, expected: [['Control', 'Space']] },
    {
      hotkey: 'Alt+ArrowUp Alt+K',
      apple: false,
      expected: [
        ['Alt', 'ArrowUp'],
        ['Alt', 'K'],
      ],
    },
    { hotkey: 'Ctrl+K', apple: false, expected: [] },
    { hotkey: '', apple: true, expected: [] },
  ])('returns $expected for $hotkey, apple $apple', ({ hotkey, apple, expected }) => {
    expect(api.getHotkeyKeys(hotkey, { apple })).toEqual(expected)
  })
})

describe.skipIf(api.getAriaKeyshortcuts == null)('getAriaKeyshortcuts', () => {
  it.each([
    { hotkey: 'Mod+K', apple: true, expected: 'Meta+K' },
    { hotkey: 'Mod+K', apple: false, expected: 'Control+K' },
    { hotkey: 'Shift+Mod+P', apple: true, expected: 'Shift+Meta+P' },
    { hotkey: 'Mod+k', apple: false, expected: 'Control+K' },
    { hotkey: '?', apple: false, expected: '?' },
    { hotkey: 'Control+Plus', apple: true, expected: 'Control+Plus' },
    { hotkey: 'Alt+ArrowUp Alt+K', apple: false, expected: 'Alt+ArrowUp Alt+K' },
  ])('writes $expected for $hotkey, apple $apple', ({ hotkey, apple, expected }) => {
    expect(api.getAriaKeyshortcuts(hotkey, { apple })).toBe(expected)
  })
})

describe.skipIf(api.getInvalidHotkeyWarning == null)('getInvalidHotkeyWarning', () => {
  it('starts with Base UI: and names the hotkey', () => {
    const text = api.getInvalidHotkeyWarning('Ctrl+K')

    expect(text.startsWith('Base UI: ')).toBe(true)
    expect(text).toContain('Ctrl+K')
  })
})
