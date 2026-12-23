import {
  COLOR_MODE_QUERY,
  REASONS,
  Store,
  createGenericEventDetails,
  getColorModeSettings,
  parseColorModePreference,
  resolveColorMode,
} from '@hamur/ui-core'
import type {
  ColorModeChangeEventDetails,
  ColorModeChangeReason,
  ColorModeOptions,
  ColorModePreference,
  ColorModeSettings,
  ColorModeState,
  ColorModeValue,
} from '@hamur/ui-core'
import { createMediaQuerySource } from './media-query'
import { createStoredValue } from './stored-value'

export interface ColorMode {
  /** The options the store was made with, for `getColorModePrehydrationScript`. */
  readonly options: ColorModeOptions
  getSnapshot: () => ColorModeState
  /** The server's and the first client render's state, for the choice the server read, if any. */
  getServerSnapshot: (serverPreference?: ColorModePreference | null) => ColorModeState
  subscribe: (listener: (state: ColorModeState) => void) => () => void
  /** Keeps the choice and shows it. Does nothing on the server or while `forcedMode` is set. */
  setPreference: (preference: ColorModePreference) => void
  /** Removes the listeners. `<html>` stays as it is. */
  destroy: () => void
}

const isSameState = (a: ColorModeState, b: ColorModeState) =>
  a.preference === b.preference && a.mode === b.mode && a.systemMode === b.systemMode

function writeRoot(settings: ColorModeSettings, state: ColorModeState) {
  const doc = document
  const mode = state.mode as ColorModeValue
  const root = doc.documentElement
  root.setAttribute('data-color-mode', mode)
  root.setAttribute('data-color-mode-preference', state.preference)
  for (const name of settings.darkClasses) root.classList.toggle(name, mode === 'dark')
  root.style.colorScheme = mode
  if (!settings.themeColor) return
  let metas: ArrayLike<HTMLMetaElement> = doc.querySelectorAll<HTMLMetaElement>(
    'meta[name="theme-color"]',
  )
  if (metas.length === 0) {
    const meta = doc.createElement('meta')
    meta.name = 'theme-color'
    doc.head.append(meta)
    metas = [meta]
  }
  for (const meta of Array.from(metas)) meta.content = settings.themeColor[mode]
}

/** The document's color mode: the reader's choice, kept, and in step with the system and other tabs. */
export function createColorMode(options: ColorModeOptions = {}): ColorMode {
  const settings = getColorModeSettings(options)
  const serverSnapshots = new Map<ColorModePreference, ColorModeState>()
  const getServerSnapshot = (serverPreference?: ColorModePreference | null) => {
    const preference = parseColorModePreference(serverPreference) ?? settings.defaultPreference
    let snapshot = serverSnapshots.get(preference)
    if (!snapshot) {
      snapshot = resolveColorMode(settings, preference, undefined)
      serverSnapshots.set(preference, snapshot)
    }
    return snapshot
  }

  if (typeof document === 'undefined') {
    return {
      options,
      getSnapshot: () => getServerSnapshot(),
      getServerSnapshot,
      subscribe: () => () => {},
      setPreference: () => {},
      destroy: () => {},
    }
  }

  const stored = createStoredValue(window, settings, parseColorModePreference)
  const system = createMediaQuerySource(COLOR_MODE_QUERY)
  const resolve = (preference: ColorModePreference | null) =>
    resolveColorMode(settings, preference, system.getSnapshot() ? 'dark' : 'light')
  const store = new Store(resolve(stored.read()))
  writeRoot(settings, store.state)

  let active = true

  const show = (
    preference: ColorModePreference | null,
    reason: ColorModeChangeReason,
    event?: Event,
  ) => {
    const next = resolve(preference)
    writeRoot(settings, next)
    if (isSameState(next, store.state)) return
    store.setState(next)
    if (store.state !== next) return
    options.onColorModeChange?.(
      next,
      createGenericEventDetails(reason, event) as ColorModeChangeEventDetails,
    )
  }

  const stopSystem = system.subscribe((event?: Event) =>
    show(store.state.preference, REASONS.media, event),
  )
  const stopStored = stored.watch((preference, event) => show(preference, REASONS.storage, event))

  return {
    options,
    getSnapshot: () => store.state,
    getServerSnapshot,
    subscribe: store.subscribe,
    setPreference(value) {
      const preference = parseColorModePreference(value)
      if (!active || !preference || settings.forcedMode) return
      stored.write(preference)
      show(preference, REASONS.none)
    },
    destroy() {
      active = false
      stopSystem()
      stopStored()
    },
  }
}
