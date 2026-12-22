import {
  COLOR_MODE_QUERY,
  REASONS,
  Store,
  createGenericEventDetails,
  getColorModeCookie,
  getColorModeSettings,
  parseColorModePreference,
  readColorModeCookie,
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
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { createMediaQuerySource } from './media-query'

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

function writeRoot(doc: Document, settings: ColorModeSettings, state: ColorModeState) {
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

function readStored(win: Window, settings: ColorModeSettings): ColorModePreference | null {
  const key = settings.storageKey
  if (key === null) return null
  try {
    return settings.storage === 'cookie'
      ? readColorModeCookie(win.document.cookie, key)
      : parseColorModePreference(win.localStorage.getItem(key))
  } catch {
    return null
  }
}

function writeStored(win: Window, settings: ColorModeSettings, preference: ColorModePreference) {
  const key = settings.storageKey
  if (key === null) return
  try {
    if (settings.storage === 'cookie') win.document.cookie = getColorModeCookie(key, preference)
    else win.localStorage.setItem(key, preference)
  } catch {
    return
  }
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

  const doc = document
  const win = window
  const system = createMediaQuerySource(COLOR_MODE_QUERY)
  const getSystemMode = () => (system.getSnapshot() ? 'dark' : 'light')
  const store = new Store(resolveColorMode(settings, readStored(win, settings), getSystemMode()))
  writeRoot(doc, settings, store.state)

  let active = true
  let kept = true

  const show = (
    preference: ColorModePreference | null,
    reason: ColorModeChangeReason,
    event?: Event,
  ) => {
    const next = resolveColorMode(settings, preference, getSystemMode())
    writeRoot(doc, settings, next)
    if (isSameState(next, store.state)) return
    store.setState(next)
    if (store.state !== next) return
    options.onColorModeChange?.(
      next,
      createGenericEventDetails(reason, event) as ColorModeChangeEventDetails,
    )
  }
  const receive = (preference: ColorModePreference | null, event: Event) => {
    kept = true
    show(preference, REASONS.storage, event)
  }

  const cleanups = [
    system.subscribe((event?: Event) => show(store.state.preference, REASONS.media, event)),
  ]
  const key = settings.storageKey
  let channel: BroadcastChannel | null = null
  if (key !== null) {
    if (settings.storage === 'local') {
      cleanups.push(
        addEventListener(win, 'storage', (event) => {
          if (event.key !== key && event.key !== null) return
          if (event.storageArea !== win.localStorage) return
          receive(parseColorModePreference(event.newValue), event)
        }),
      )
    } else if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(key)
      channel.onmessage = (event) => {
        const preference = parseColorModePreference(event.data)
        if (preference) receive(preference, event)
      }
      cleanups.push(() => channel?.close())
    }
    cleanups.push(
      addEventListener(win, 'pageshow', (event) => {
        if (event.persisted && kept) receive(readStored(win, settings), event)
      }),
    )
  }

  return {
    options,
    getSnapshot: () => store.state,
    getServerSnapshot,
    subscribe: store.subscribe,
    setPreference(value) {
      const preference = parseColorModePreference(value)
      if (!active || !preference || settings.forcedMode) return
      writeStored(win, settings, preference)
      kept = readStored(win, settings) === preference
      channel?.postMessage(preference)
      show(preference, REASONS.none)
    },
    destroy() {
      active = false
      for (const cleanup of cleanups.splice(0)) cleanup()
    },
  }
}
