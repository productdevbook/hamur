export interface Shortcut {
  ctrl: boolean
  alt: boolean
  shift: boolean
  meta: boolean
  /** The `KeyboardEvent.code` of the key: `KeyD`, `Digit1`, `F5`. */
  code: string
}

const MODIFIERS = ["ctrl", "alt", "shift", "meta"] as const
type Modifier = (typeof MODIFIERS)[number]

/** Modifiers each at most once, then one key `a`–`z`, `0`–`9` or `f1`–`f12`; case ignored. */
export function parseShortcut(text: string): Shortcut | undefined {
  const parts = text
    .toLowerCase()
    .split("+")
    .map((part) => part.trim())
  const key = parts.pop() ?? ""
  const shortcut: Shortcut = { ctrl: false, alt: false, shift: false, meta: false, code: "" }
  for (const part of parts) {
    if (!MODIFIERS.includes(part as Modifier) || shortcut[part as Modifier]) return undefined
    shortcut[part as Modifier] = true
  }
  if (/^[a-z]$/.test(key)) shortcut.code = `Key${key.toUpperCase()}`
  else if (/^[0-9]$/.test(key)) shortcut.code = `Digit${key}`
  else if (/^f(?:[1-9]|1[0-2])$/.test(key)) shortcut.code = key.toUpperCase()
  else return undefined
  return shortcut
}

/** Matched by `code`, so `alt` on macOS, which changes `key`, still matches. */
export function matchesShortcut(
  event: Pick<KeyboardEvent, "code" | "ctrlKey" | "altKey" | "shiftKey" | "metaKey">,
  shortcut: Shortcut,
): boolean {
  return (
    event.code === shortcut.code &&
    event.ctrlKey === shortcut.ctrl &&
    event.altKey === shortcut.alt &&
    event.shiftKey === shortcut.shift &&
    event.metaKey === shortcut.meta
  )
}

/** A keydown in a field the user types into is not a shortcut. */
export function isTyping(event: Event): boolean {
  const target = event.composedPath()[0]
  if (!(target instanceof HTMLElement)) return false
  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  )
}
