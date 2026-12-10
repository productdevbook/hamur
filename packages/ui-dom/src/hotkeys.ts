import {
  getHotkeyChordKeys,
  getHotkeyKeys as getHotkeyKeysFor,
  getInvalidHotkeyWarning,
  matchesHotkey as matchesHotkeyFor,
  matchesHotkeyChord,
  parseHotkey,
  resolveHotkeyChord,
} from '@hamur/ui-core'
import type {
  HotkeyCallback,
  HotkeyChord,
  HotkeyPlatformOptions,
  RegisterHotkeyOptions,
} from '@hamur/ui-core'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { createLogOnce } from '@hamur/ui-utils/createLogOnce'
import { isElementDisabled } from '@hamur/ui-utils/isElementDisabled'
import { platform } from '@hamur/ui-utils/platform'
import { closest, contains } from '@hamur/ui-utils/shadowDom'
import { EDITABLE_SELECTOR } from './editable-target'

// Core's warning text carries the `Base UI:` prefix already.
const warnOnce = createLogOnce('warn')

const HIDDEN_SELECTOR = '[hidden], [inert], [aria-hidden="true"]'

const NOT_TEXT_INPUT_TYPES = new Set([
  'button',
  'submit',
  'reset',
  'checkbox',
  'radio',
  'range',
  'color',
  'file',
  'image',
])

const PRESSABLE_SELECTOR = [
  'button',
  'a[href]',
  'summary',
  ...['checkbox', 'radio', 'button', 'submit', 'reset', 'color', 'file', 'image'].map(
    (type) => `input[type="${type}"]`,
  ),
  ...[
    'button',
    'link',
    'checkbox',
    'switch',
    'radio',
    'tab',
    'option',
    'menuitem',
    'menuitemcheckbox',
    'menuitemradio',
    'treeitem',
  ].map((role) => `[role="${role}"]`),
].join(',')

const TYPEAHEAD_ROLES = ['listbox', 'menu', 'menubar', 'tree', 'treegrid', 'grid']

const TYPEAHEAD_SELECTOR = TYPEAHEAD_ROLES.map((role) => `[role="${role}"]`).join(',')

const NAVIGATION_SELECTOR = [
  'input[type="range"]',
  'input[type="radio"]',
  ...['slider', 'spinbutton', ...TYPEAHEAD_ROLES, 'tablist', 'radiogroup', 'toolbar'].map(
    (role) => `[role="${role}"]`,
  ),
].join(',')

const NAVIGATION_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'PageUp',
  'PageDown',
])

const FUNCTION_KEY = /^F(?:[1-9]|1\d|2[0-4])$/

interface Registration {
  chords: HotkeyChord[]
  callback: HotkeyCallback
  target: Element | Document
  control: Element | undefined
  editable: boolean | undefined
  repeat: boolean
  preventDefault: boolean
}

interface WindowRegistry {
  registrations: Registration[]
  removeListener: () => void
}

const registries = new WeakMap<Window, WindowRegistry>()
const controls = new WeakMap<Element, Registration[]>()
const writtenShortcuts = new WeakMap<Element, string>()

const noop = () => {}

function isDocument(node: Element | Document): node is Document {
  return node.nodeType === 9
}

function isElement(node: unknown): node is Element {
  return (node as Node | null)?.nodeType === 1
}

/** Whether a `keydown` matches `hotkey`, `apple` defaulting to the detected platform. */
export function matchesHotkey(
  event: KeyboardEvent,
  hotkey: string,
  options?: HotkeyPlatformOptions,
): boolean {
  return matchesHotkeyFor(event, hotkey, { apple: options?.apple ?? platform.os.apple })
}

/** The tokens of each alternative in display order, `Mod` resolved for the detected platform. */
export function getHotkeyKeys(hotkey: string, options?: HotkeyPlatformOptions): string[][] {
  return getHotkeyKeysFor(hotkey, { apple: options?.apple ?? platform.os.apple })
}

function getTextEntry(element: Element) {
  const field = closest(element, EDITABLE_SELECTOR)
  if (!field) {
    return (element as HTMLElement).isContentEditable === true ? element : null
  }
  if (field.localName === 'input') {
    return NOT_TEXT_INPUT_TYPES.has((field as HTMLInputElement).type.toLowerCase()) ? null : field
  }
  return field
}

/**
 * The element that owns the key of `chord` with focus on `element` (decision 85 rows 21 to 23): a
 * text field, a pressable for Space and Enter, a composite for its navigation and typeahead keys.
 */
export function getHotkeyKeyOwner(
  element: Element,
  chord: HotkeyChord,
  apple: boolean,
  editable?: boolean,
): Element | null {
  const modifiers = resolveHotkeyChord(chord, apple)
  const textEntry = getTextEntry(element)
  if (textEntry) {
    if (editable !== undefined) {
      return editable ? null : textEntry
    }
    const passes =
      modifiers.control ||
      modifiers.meta ||
      (chord.kind === 'named' && FUNCTION_KEY.test(chord.token))
    return passes ? null : textEntry
  }
  if (modifiers.control || modifiers.alt || modifiers.meta) {
    return null
  }
  if (chord.token === 'Space' || chord.token === 'Enter') {
    const pressable = closest(element, PRESSABLE_SELECTOR)
    if (pressable) {
      return pressable
    }
  }
  if (chord.kind === 'named' && NAVIGATION_KEYS.has(chord.token)) {
    return closest(element, NAVIGATION_SELECTOR)
  }
  if (chord.kind !== 'named') {
    return closest(element, TYPEAHEAD_SELECTOR)
  }
  return null
}

function isOutsideNativeModal(control: Element) {
  try {
    return (
      control.ownerDocument.querySelector('dialog:modal') != null &&
      closest(control, 'dialog:modal') == null
    )
  } catch {
    // An engine without `:modal` has no native modal dialog to look for.
    return false
  }
}

function isControlAvailable(control: Element | undefined) {
  if (!control) {
    return true
  }
  return (
    control.isConnected &&
    !isElementDisabled(control as HTMLElement) &&
    closest(control, HIDDEN_SELECTOR) == null &&
    !isOutsideNativeModal(control)
  )
}

function isRegistrationMatch(
  registration: Registration,
  event: KeyboardEvent,
  focused: Element | null,
  apple: boolean,
) {
  return registration.chords.some((chord) => {
    if (!matchesHotkeyChord(event, chord, apple)) {
      return false
    }
    const owner = focused && getHotkeyKeyOwner(focused, chord, apple, registration.editable)
    if (!owner) {
      return true
    }
    const { target } = registration
    return !isDocument(target) && contains(owner, target)
  })
}

function handleKeyDown(registry: WindowRegistry, event: KeyboardEvent) {
  if (event.defaultPrevented) {
    return
  }
  const path = event.composedPath()
  const focused = isElement(path[0]) ? path[0] : null
  const apple = platform.os.apple

  let chosen: Registration | undefined
  let chosenIndex = Infinity
  for (const registration of registry.registrations) {
    const index = path.indexOf(registration.target)
    if (
      index === -1 ||
      index > chosenIndex ||
      !isRegistrationMatch(registration, event, focused, apple) ||
      !isControlAvailable(registration.control)
    ) {
      continue
    }
    chosen = registration
    chosenIndex = index
  }

  if (!chosen) {
    return
  }
  if (chosen.preventDefault) {
    event.preventDefault()
  }
  if (event.repeat && !chosen.repeat) {
    return
  }
  chosen.callback(event)
}

function syncShortcuts(control: Element) {
  const current = control.getAttribute('aria-keyshortcuts')
  if (current !== null && current !== writtenShortcuts.get(control)) {
    return
  }
  const apple = platform.os.apple
  const shortcuts: string[] = []
  for (const registration of controls.get(control) ?? []) {
    for (const chord of registration.chords) {
      const shortcut = getHotkeyChordKeys(chord, apple).join('+')
      if (!shortcuts.includes(shortcut)) {
        shortcuts.push(shortcut)
      }
    }
  }
  if (shortcuts.length === 0) {
    control.removeAttribute('aria-keyshortcuts')
    writtenShortcuts.delete(control)
    return
  }
  const value = shortcuts.join(' ')
  control.setAttribute('aria-keyshortcuts', value)
  writtenShortcuts.set(control, value)
}

function getTargetWindow(target: Element | Document) {
  return isDocument(target) ? target.defaultView : target.ownerDocument.defaultView
}

/** Runs `callback` when `hotkey` is pressed; returns the function that removes it. */
export function registerHotkey(
  hotkey: string,
  callback: HotkeyCallback,
  options: RegisterHotkeyOptions = {},
): () => void {
  if (typeof window === 'undefined') {
    return noop
  }
  const chords = parseHotkey(hotkey)
  if (!chords) {
    if (process.env.NODE_ENV !== 'production') {
      warnOnce(getInvalidHotkeyWarning(hotkey))
    }
    return noop
  }
  const target = options.target ?? document
  const win = getTargetWindow(target)
  if (!win) {
    return noop
  }

  const registration: Registration = {
    chords,
    callback,
    target,
    control: options.control,
    editable: options.editable,
    repeat: options.repeat ?? false,
    preventDefault: options.preventDefault ?? true,
  }

  let registry = registries.get(win)
  if (!registry) {
    const created: WindowRegistry = { registrations: [], removeListener: noop }
    created.removeListener = addEventListener(win, 'keydown', (event: KeyboardEvent) =>
      handleKeyDown(created, event),
    )
    registries.set(win, created)
    registry = created
  }
  registry.registrations.push(registration)

  const { control } = registration
  if (control) {
    const list = controls.get(control) ?? []
    list.push(registration)
    controls.set(control, list)
    syncShortcuts(control)
  }

  let registered = true
  const owner = registry
  return () => {
    if (!registered) {
      return
    }
    registered = false
    owner.registrations.splice(owner.registrations.indexOf(registration), 1)
    if (owner.registrations.length === 0) {
      owner.removeListener()
      registries.delete(win)
    }
    if (control) {
      const list = controls.get(control) ?? []
      list.splice(list.indexOf(registration), 1)
      if (list.length === 0) {
        controls.delete(control)
      }
      syncShortcuts(control)
    }
  }
}
