import { createCookie, readCookie } from './cookie'
import type { REASONS } from './events'

export type ColorModePreference = 'light' | 'dark' | 'system'
export type ColorModeValue = 'light' | 'dark'
export type ColorModeStorage = 'local' | 'cookie'

export interface ColorModeState {
  /** The reader's choice. */
  preference: ColorModePreference
  /** The mode shown, `undefined` while the server cannot know it. */
  mode: ColorModeValue | undefined
  /** The operating system's mode, `undefined` while the server cannot know it. */
  systemMode: ColorModeValue | undefined
  /** Whether `forcedMode` is set, so a choice changes nothing. */
  forced: boolean
}

export type ColorModeChangeReason =
  | typeof REASONS.none
  | typeof REASONS.media
  | typeof REASONS.storage

export interface ColorModeChangeEventDetails {
  /** `none` for a call to `setPreference`, `media` for the system, `storage` for another tab. */
  reason: ColorModeChangeReason
  event: Event
}

export interface ColorModeOptions {
  /**
   * The key the choice is kept under. `null` keeps nothing.
   * @default 'color-mode'
   */
  storageKey?: string | null | undefined
  /**
   * Where the choice is kept: `localStorage`, or a cookie a server can read.
   * @default 'local'
   */
  storage?: ColorModeStorage | undefined
  /**
   * The preference of a reader who has made no choice.
   * @default 'system'
   */
  defaultPreference?: ColorModePreference | undefined
  /**
   * The class on `<html>` while the mode is dark, or several separated by spaces. `null` writes none.
   * @default 'dark'
   */
  darkClass?: string | null | undefined
  /** The mode the page always shows. The reader's stored choice is left as it is. */
  forcedMode?: ColorModeValue | undefined
  /** The `content` of `<meta name="theme-color">` in each mode. */
  themeColor?: Record<ColorModeValue, string> | undefined
  /** Called after the state changed. */
  onColorModeChange?:
    | ((state: ColorModeState, details: ColorModeChangeEventDetails) => void)
    | undefined
}

export interface ColorModeSettings {
  storageKey: string | null
  storage: ColorModeStorage
  defaultPreference: ColorModePreference
  darkClasses: string[]
  forcedMode: ColorModeValue | null
  themeColor: Record<ColorModeValue, string> | null
}

export const COLOR_MODE_DEFAULTS = {
  storageKey: 'color-mode',
  storage: 'local' as ColorModeStorage,
  defaultPreference: 'system' as ColorModePreference,
  darkClass: 'dark',
}

export const COLOR_MODE_QUERY = '(prefers-color-scheme: dark)'

/** The options with their defaults. */
export function getColorModeSettings(options: ColorModeOptions = {}): ColorModeSettings {
  const { storageKey, darkClass } = options
  return {
    storageKey: storageKey === undefined ? COLOR_MODE_DEFAULTS.storageKey : storageKey,
    storage: options.storage ?? COLOR_MODE_DEFAULTS.storage,
    defaultPreference: options.defaultPreference ?? COLOR_MODE_DEFAULTS.defaultPreference,
    darkClasses: (darkClass === undefined ? COLOR_MODE_DEFAULTS.darkClass : (darkClass ?? ''))
      .split(/\s+/)
      .filter(Boolean),
    forcedMode: options.forcedMode ?? null,
    themeColor: options.themeColor ?? null,
  }
}

/** A stored value read back, `null` when it is not a preference. */
export function parseColorModePreference(raw: unknown): ColorModePreference | null {
  return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : null
}

/** The state of a stored choice (`null` for none) under the system's mode. */
export function resolveColorMode(
  settings: ColorModeSettings,
  stored: ColorModePreference | null,
  systemMode: ColorModeValue | undefined,
): ColorModeState {
  const preference = stored ?? settings.defaultPreference
  return {
    preference,
    mode: settings.forcedMode ?? (preference === 'system' ? systemMode : preference),
    systemMode,
    forced: settings.forcedMode !== null,
  }
}

export interface ColorModeRootAttributes {
  'data-color-mode'?: ColorModeValue
  'data-color-mode-preference': ColorModePreference
  class?: string
  style?: string
}

/** The HTML attributes a server writes on `<html>` for the choice it read, `null` for none. */
export function getColorModeRootAttributes(
  preference: ColorModePreference | null | undefined,
  options?: ColorModeOptions,
): ColorModeRootAttributes {
  const settings = getColorModeSettings(options)
  const state = resolveColorMode(settings, parseColorModePreference(preference), undefined)
  const attributes: ColorModeRootAttributes = { 'data-color-mode-preference': state.preference }
  if (state.mode) {
    attributes['data-color-mode'] = state.mode
    attributes.style = `color-scheme: ${state.mode};`
    if (state.mode === 'dark' && settings.darkClasses.length > 0) {
      attributes.class = settings.darkClasses.join(' ')
    }
  }
  return attributes
}

/** The choice in a request's `Cookie` header, `null` when absent or malformed. */
export function readColorModeCookie(
  cookieHeader: string | null | undefined,
  key: string = COLOR_MODE_DEFAULTS.storageKey,
): ColorModePreference | null {
  return parseColorModePreference(readCookie(cookieHeader, key))
}

/** The `document.cookie` assignment that keeps the choice. */
export const getColorModeCookie = (key: string, preference: ColorModePreference) =>
  createCookie(key, preference)
