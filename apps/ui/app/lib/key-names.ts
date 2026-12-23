/** The names, legends and widths of the keys, for a cap and for what listens to the keyboard. */

/** A key's legend, and its cap's width in heights. */
export const KEYS: Record<string, { label: string; width: number }> = {
  Tab: { label: 'Tab', width: 1.5 },
  Shift: { label: 'Shift', width: 1.7 },
  Control: { label: 'Ctrl', width: 1.3 },
  Meta: { label: '⌘', width: 1.1 },
  Alt: { label: 'Alt', width: 1.2 },
  Escape: { label: 'Esc', width: 1.3 },
  Enter: { label: 'Enter', width: 1.9 },
  Space: { label: 'Space', width: 2.8 },
  ArrowUp: { label: '', width: 1 },
  ArrowDown: { label: '', width: 1 },
  ArrowLeft: { label: '', width: 1 },
  ArrowRight: { label: '', width: 1 },
  Home: { label: 'Home', width: 1.4 },
  End: { label: 'End', width: 1.2 },
  PageUp: { label: 'PgUp', width: 1.35 },
  PageDown: { label: 'PgDn', width: 1.35 },
  Backspace: { label: 'Bksp', width: 1.5 },
  Delete: { label: 'Del', width: 1.2 },
}

/** A key as the tables name it, from an event's `key` or an older name of it. */
export const keyName = (key: string) =>
  ({ ' ': 'Space', Esc: 'Escape', Ctrl: 'Control' })[key] ??
  (key.length === 1 ? key.toUpperCase() : key)

export const FIELD =
  'input:not([type="checkbox"], [type="radio"], [type="button"], [type="range"]), textarea, [contenteditable="true"]'

/** Whether a key belongs to what has focus: a field, or anything that takes keys itself. */
export const takesKeys = (el: Element | null) =>
  !!el?.closest(`${FIELD}, select, [role]:not([role="group"], [role="region"], [role="main"])`)
