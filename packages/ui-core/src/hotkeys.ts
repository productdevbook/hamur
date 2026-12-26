export type HotkeyCallback = (event: KeyboardEvent) => void

export interface RegisterHotkeyOptions {
  /** The hotkey applies while focus is inside this element. Default: the document. */
  target?: Element | Document | undefined
  /** The element the hotkey activates or focuses; it gets `aria-keyshortcuts`. */
  control?: Element | undefined
  /** Whether the hotkey fires while focus is in a text field. Default: when it has Control or Meta. */
  editable?: boolean | undefined
  /** Whether a held key's auto-repeat runs the callback again. Default: false. */
  repeat?: boolean | undefined
  /** Whether the browser's action for the key is prevented. Default: true. */
  preventDefault?: boolean | undefined
}

export interface HotkeyPlatformOptions {
  /** Whether `Mod` is Meta (Command). Default: detected from the browser, false on the server. */
  apple?: boolean | undefined
}

/** The fields of a `keydown` event the matcher reads. */
export interface HotkeyKeyEvent {
  key: string
  code: string
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
  metaKey: boolean
  isComposing: boolean
  keyCode: number
  getModifierState(key: string): boolean
}

export type HotkeyKeyKind = 'letter' | 'digit' | 'named' | 'character'

/** One alternative of a hotkey string, with `Mod` kept apart until the platform is known. */
export interface HotkeyChord {
  control: boolean
  alt: boolean
  shift: boolean
  meta: boolean
  mod: boolean
  kind: HotkeyKeyKind
  /** The token as displayed and written in `aria-keyshortcuts`: `K`, `2`, `Space`, `Plus`, `?`. */
  token: string
  /** The `event.key` it is compared with: the uppercase letter, the digit, `' '`, `'+'`. */
  value: string
}

const MODIFIERS = new Set(['Control', 'Alt', 'Shift', 'Meta', 'Mod'])

const NAMED_KEYS = new Set([
  'Enter',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'End',
  'Home',
  'PageDown',
  'PageUp',
  'Backspace',
  'Clear',
  'Copy',
  'CrSel',
  'Cut',
  'Delete',
  'EraseEof',
  'ExSel',
  'Insert',
  'Paste',
  'Redo',
  'Undo',
  'Accept',
  'Again',
  'Attn',
  'Cancel',
  'ContextMenu',
  'Escape',
  'Execute',
  'Find',
  'Help',
  'Pause',
  'Play',
  'Props',
  'Select',
  'ZoomIn',
  'ZoomOut',
  'BrightnessDown',
  'BrightnessUp',
  'Eject',
  'LogOff',
  'Power',
  'PowerOff',
  'PrintScreen',
  'Hibernate',
  'Standby',
  'WakeUp',
  'MediaFastForward',
  'MediaPause',
  'MediaPlay',
  'MediaPlayPause',
  'MediaRecord',
  'MediaRewind',
  'MediaStop',
  'MediaTrackNext',
  'MediaTrackPrevious',
  'AudioVolumeDown',
  'AudioVolumeMute',
  'AudioVolumeUp',
  'BrowserBack',
  'BrowserFavorites',
  'BrowserForward',
  'BrowserHome',
  'BrowserRefresh',
  'BrowserSearch',
  'BrowserStop',
])

const FUNCTION_KEY = /^F(?:[1-9]|1\d|2[0-4])$/
const ASCII_LETTER = /^[A-Za-z]$/
const ASCII_DIGIT = /^\d$/

function parseKey(token: string): Pick<HotkeyChord, 'kind' | 'token' | 'value'> | null {
  if (token === 'Space') {
    return { kind: 'named', token, value: ' ' }
  }
  if (token === 'Plus') {
    return { kind: 'character', token, value: '+' }
  }
  if (ASCII_LETTER.test(token)) {
    const upper = token.toUpperCase()
    return { kind: 'letter', token: upper, value: upper }
  }
  if (ASCII_DIGIT.test(token)) {
    return { kind: 'digit', token, value: token }
  }
  if (NAMED_KEYS.has(token) || FUNCTION_KEY.test(token)) {
    return { kind: 'named', token, value: token }
  }
  const characters = [...token]
  if (characters.length === 1 && !/[\s\p{C}]/u.test(token)) {
    return { kind: 'character', token, value: token }
  }
  return null
}

function parseChord(alternative: string): HotkeyChord | null {
  const parts = alternative.split('+')
  const keyToken = parts.pop() as string
  const chord = { control: false, alt: false, shift: false, meta: false, mod: false }
  for (const part of parts) {
    if (!MODIFIERS.has(part)) {
      return null
    }
    const name = part.toLowerCase() as keyof typeof chord
    if (chord[name]) {
      return null
    }
    chord[name] = true
  }
  const key = parseKey(keyToken)
  if (!key || (chord.shift && key.kind === 'character')) {
    return null
  }
  return { ...chord, ...key }
}

/** The alternatives of `hotkey`, or `null` when the string is invalid (decision 85 rows 5 to 8). */
export function parseHotkey(hotkey: string): HotkeyChord[] | null {
  if (hotkey === '') {
    return null
  }
  const chords: HotkeyChord[] = []
  for (const alternative of hotkey.split(' ')) {
    const chord = alternative === '' ? null : parseChord(alternative)
    if (!chord) {
      return null
    }
    chords.push(chord)
  }
  return chords
}

/** Whether `hotkey` is a valid hotkey string. */
export function isValidHotkey(hotkey: string): boolean {
  return parseHotkey(hotkey) != null
}

/** The chord's modifiers with `Mod` resolved for the platform. */
export function resolveHotkeyChord(chord: HotkeyChord, apple: boolean) {
  return {
    control: chord.control || (chord.mod && !apple),
    alt: chord.alt,
    shift: chord.shift,
    meta: chord.meta || (chord.mod && apple),
  }
}

/** Whether a `keydown` belongs to an IME composition and so matches no hotkey. */
export function isComposingKeyEvent(event: HotkeyKeyEvent) {
  return (
    event.isComposing ||
    event.keyCode === 229 ||
    (event as KeyboardEvent).which === 229 ||
    event.key === 'Process'
  )
}

/** Whether a `keydown` matches one alternative (decision 85 rows 9 to 15). */
export function matchesHotkeyChord(event: HotkeyKeyEvent, chord: HotkeyChord, apple: boolean) {
  if (isComposingKeyEvent(event)) {
    return false
  }
  const altGraph = event.getModifierState?.('AltGraph') === true
  const modifiers = resolveHotkeyChord(chord, apple)
  if (
    modifiers.control !== (altGraph ? false : event.ctrlKey) ||
    modifiers.alt !== (altGraph ? false : event.altKey) ||
    modifiers.meta !== event.metaKey
  ) {
    return false
  }

  const { key } = event
  switch (chord.kind) {
    case 'letter':
      if (modifiers.shift !== event.shiftKey) {
        return false
      }
      if (ASCII_LETTER.test(key)) {
        return key.toUpperCase() === chord.value
      }
      return !altGraph && event.code === `Key${chord.value}`
    case 'digit':
      if (modifiers.shift !== event.shiftKey) {
        return false
      }
      if (ASCII_DIGIT.test(key)) {
        return key === chord.value
      }
      return (
        !altGraph && (event.code === `Digit${chord.value}` || event.code === `Numpad${chord.value}`)
      )
    case 'named':
      return modifiers.shift === event.shiftKey && key === chord.value
    default:
      return key === chord.value
  }
}

/** Whether a `keydown` event matches `hotkey`. `apple` defaults to `false`. */
export function matchesHotkey(
  event: HotkeyKeyEvent,
  hotkey: string,
  options?: HotkeyPlatformOptions,
): boolean {
  const chords = parseHotkey(hotkey)
  const apple = options?.apple ?? false
  return chords != null && chords.some((chord) => matchesHotkeyChord(event, chord, apple))
}

/** The tokens of one alternative in display order: Control, Alt, Shift, Meta, then the key. */
export function getHotkeyChordKeys(chord: HotkeyChord, apple: boolean): string[] {
  const modifiers = resolveHotkeyChord(chord, apple)
  const keys: string[] = []
  if (modifiers.control) keys.push('Control')
  if (modifiers.alt) keys.push('Alt')
  if (modifiers.shift) keys.push('Shift')
  if (modifiers.meta) keys.push('Meta')
  keys.push(chord.token)
  return keys
}

/** The tokens of each alternative in display order, `Mod` resolved; `[]` when invalid. */
export function getHotkeyKeys(hotkey: string, options?: HotkeyPlatformOptions): string[][] {
  const apple = options?.apple ?? false
  return parseHotkey(hotkey)?.map((chord) => getHotkeyChordKeys(chord, apple)) ?? []
}

/** The `aria-keyshortcuts` value of `hotkey`; `''` when invalid. */
export function getAriaKeyshortcuts(hotkey: string, options?: HotkeyPlatformOptions): string {
  return getHotkeyKeys(hotkey, options)
    .map((keys) => keys.join('+'))
    .join(' ')
}

export function getInvalidHotkeyWarning(hotkey: string) {
  return (
    `Base UI: The hotkey "${hotkey}" is not valid, so registerHotkey() registered nothing and ` +
    'the shortcut does nothing. A hotkey is zero or more of the modifiers Control, Alt, Shift, ' +
    'Meta and Mod, each once and in that exact case, then one key, joined by "+" (for example ' +
    '"Mod+K"); Tab, a modifier as the key and Shift with a symbol are refused. Check a stored ' +
    'or user-entered hotkey with isValidHotkey().'
  )
}
