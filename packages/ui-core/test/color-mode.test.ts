import { describe, expect, it } from 'vitest'
import {
  getColorModeCookie,
  getColorModeRootAttributes,
  getColorModeSettings,
  parseColorModePreference,
  readColorModeCookie,
  resolveColorMode,
} from '../src/color-mode'
import type { ColorModeOptions, ColorModePreference, ColorModeValue } from '../src/color-mode'

describe('getColorModeSettings', () => {
  it('fills the defaults', () => {
    expect(getColorModeSettings()).toEqual({
      storageKey: 'color-mode',
      storage: 'local',
      defaultPreference: 'system',
      darkClasses: ['dark'],
      forcedMode: null,
      themeColor: null,
    })
  })

  it('keeps a `null` key and splits the classes', () => {
    expect(getColorModeSettings({ storageKey: null }).storageKey).toBeNull()
    expect(getColorModeSettings({ darkClass: null }).darkClasses).toEqual([])
    expect(getColorModeSettings({ darkClass: ' dark  theme-dark ' }).darkClasses).toEqual([
      'dark',
      'theme-dark',
    ])
  })
})

describe('parseColorModePreference', () => {
  it.each([
    { raw: 'light', expected: 'light' },
    { raw: 'dark', expected: 'dark' },
    { raw: 'system', expected: 'system' },
    { raw: 'auto', expected: null },
    { raw: 'DARK', expected: null },
    { raw: '"dark"', expected: null },
    { raw: '', expected: null },
    { raw: null, expected: null },
    { raw: { mode: 'dark' }, expected: null },
  ])('reads $raw as $expected', ({ raw, expected }) => {
    expect(parseColorModePreference(raw)).toBe(expected)
  })
})

describe('resolveColorMode', () => {
  it.each<{
    options: ColorModeOptions
    stored: ColorModePreference | null
    system: ColorModeValue | undefined
    preference: ColorModePreference
    mode: ColorModeValue | undefined
  }>([
    { options: {}, stored: null, system: 'light', preference: 'system', mode: 'light' },
    { options: {}, stored: null, system: 'dark', preference: 'system', mode: 'dark' },
    { options: {}, stored: null, system: undefined, preference: 'system', mode: undefined },
    { options: {}, stored: 'light', system: 'dark', preference: 'light', mode: 'light' },
    { options: {}, stored: 'dark', system: 'light', preference: 'dark', mode: 'dark' },
    { options: {}, stored: 'dark', system: undefined, preference: 'dark', mode: 'dark' },
    {
      options: { defaultPreference: 'dark' },
      stored: null,
      system: 'light',
      preference: 'dark',
      mode: 'dark',
    },
    {
      options: { defaultPreference: 'dark' },
      stored: 'system',
      system: 'light',
      preference: 'system',
      mode: 'light',
    },
    {
      options: { forcedMode: 'light', defaultPreference: 'dark' },
      stored: 'dark',
      system: 'dark',
      preference: 'dark',
      mode: 'light',
    },
  ])(
    '$options with $stored stored on a $system system shows $mode',
    ({ options, stored, system, preference, mode }) => {
      expect(resolveColorMode(getColorModeSettings(options), stored, system)).toEqual({
        preference,
        mode,
        systemMode: system,
        forced: options.forcedMode !== undefined,
      })
    },
  )
})

describe('getColorModeRootAttributes', () => {
  it('writes a choice the server knows', () => {
    expect(getColorModeRootAttributes('dark')).toEqual({
      'data-color-mode': 'dark',
      'data-color-mode-preference': 'dark',
      class: 'dark',
      style: 'color-scheme: dark;',
    })
    expect(getColorModeRootAttributes('light')).toEqual({
      'data-color-mode': 'light',
      'data-color-mode-preference': 'light',
      style: 'color-scheme: light;',
    })
  })

  it.each([{ preference: 'system' as const }, { preference: null }, { preference: undefined }])(
    'leaves the mode of $preference to the browser',
    ({ preference }) => {
      expect(getColorModeRootAttributes(preference)).toEqual({
        'data-color-mode-preference': 'system',
      })
    },
  )

  it('follows the options', () => {
    expect(
      getColorModeRootAttributes(null, { defaultPreference: 'dark', darkClass: null }),
    ).toEqual({
      'data-color-mode': 'dark',
      'data-color-mode-preference': 'dark',
      style: 'color-scheme: dark;',
    })
    expect(getColorModeRootAttributes('system', { forcedMode: 'dark', darkClass: 'a b' })).toEqual({
      'data-color-mode': 'dark',
      'data-color-mode-preference': 'system',
      class: 'a b',
      style: 'color-scheme: dark;',
    })
  })
})

describe('the cookie', () => {
  it('is kept for a year on the whole site', () => {
    expect(getColorModeCookie('color-mode', 'dark')).toBe(
      'color-mode=dark; path=/; max-age=31536000; SameSite=Lax',
    )
  })

  it.each([
    { header: 'a=1; color-mode=dark; b=2', key: undefined, expected: 'dark' },
    { header: 'a=1;theme=light', key: 'theme', expected: 'light' },
    { header: 'my-color-mode=dark', key: undefined, expected: null },
    { header: 'color-mode=blue', key: undefined, expected: null },
    { header: 'color-mode=%E0%A4%A', key: undefined, expected: null },
    { header: '', key: undefined, expected: null },
    { header: null, key: undefined, expected: null },
  ])('reads $expected from "$header"', ({ header, key, expected }) => {
    expect(readColorModeCookie(header, key)).toBe(expected)
  })
})
