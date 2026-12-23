/**
 * The drawn keys of an example. They come from the component's own keyboard table (the
 * `## Keyboard` section of its content file): `keyRowsOf` reads it, `answering` says which rows
 * the focused part answers now, and `watchKeys` keeps a case of keys in step with the example:
 *
 * - it lights the keys that answer, and lowers a drawn key while the real one is down;
 * - a press of a drawn key sends a real key event to the focused element of the example, and does
 *   what the browser does by itself for a trusted one (a click, a Tab, an edit);
 * - it only reads the reader's own keys. The one it acts on is Enter while nothing has focus, which
 *   moves focus into the example in view;
 * - it listens while the case is in view, and stops with the call it returns.
 */
import { keysOf, plain, tableOf, type MdFile } from './md'

export interface KeyRow {
  /** The keys that do it: each a chord, the modifiers first. */
  chords: string[][]
  does: string
  /** The part that hears them, as the table names it; '' for the whole example. */
  part: string
}

/** The components whose keys a Keyboard section points to: `[Calendar](calendar)`. */
export const linkedKeys = (content: MdFile | null) => [
  ...new Set(
    [...(content?.sections.get('Keyboard') ?? '').matchAll(/\]\(([a-z][\w-]*)\)/g)].map(
      (m) => m[1],
    ),
  ),
]

export function keyRowsOf(content: MdFile | null): KeyRow[] {
  const table = tableOf(content?.sections.get('Keyboard'))
  return (table?.rows ?? []).flatMap(([keys, does, part]) => {
    const chords = keysOf(keys)
    if (!chords.length || /right.to.left/i.test(keys)) return []
    // A chord written for both systems is one key here.
    const once = chords.filter(
      (chord) =>
        !chord.includes('Meta') ||
        !chords.some((other) => other.join() === chord.join().replace('Meta', 'Control')),
    )
    return [{ chords: once, does: plain(does), part: plain(part ?? '').replace(/\W.*$/, '') }]
  })
}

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
const ORDER = Object.keys(KEYS)
export const MODIFIERS = ['Shift', 'Control', 'Meta', 'Alt']

/** A key as the tables name it, from an event's `key` or an older name of it. */
export const keyName = (key: string) =>
  ({ ' ': 'Space', Esc: 'Escape', Ctrl: 'Control' })[key] ??
  (key.length === 1 ? key.toUpperCase() : key)

/** The keys to draw for a table, in the order they have on a keyboard. */
export function drawnKeys(rows: KeyRow[]): string[] {
  const rank = (key: string) => (ORDER.includes(key) ? ORDER.indexOf(key) : ORDER.length)
  const named = rows.flatMap((row) => row.chords.flat().map(keyName))
  return [...new Set(named.filter((key) => key.length === 1 || key in KEYS))].toSorted(
    (a, b) => rank(a) - rank(b),
  )
}

/** The keys under an example. What Escape closes, a button opens: the tables leave out that a button takes Enter and Space. */
export function exampleKeys(rows: KeyRow[]): string[] {
  const named = drawnKeys(rows)
  return named.includes('Escape') && !named.includes('Enter')
    ? drawnKeys([...rows, { chords: [['Enter'], ['Space']], does: '', part: '' }])
    : named
}

const flat = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '')

/** What an element is by its role, where the example gives its parts no name. */
const BY_ROLE: Record<string, string[]> = {
  gridcell: ['cell'],
  spinbutton: ['segment', 'input'],
  option: ['item'],
  menuitem: ['item'],
  listbox: ['list', 'popup'],
  menu: ['popup'],
  dialog: ['popup'],
  tab: ['tab'],
  slider: ['thumb'],
}

/** The names of the parts an element is: its play mark, its slot, its custom element, its role. */
function partsOf(element: Element, ids: string[]): string[] {
  // A plain table hears no keys: only one in grid mode does.
  if (element.matches('table, tr, td, th') && !element.closest('[role="grid"], [role="treegrid"]'))
    return []
  const names: string[] = []
  const mark = element.getAttribute('data-example-part')
  if (mark) names.push(flat(mark))
  for (const name of [element.getAttribute('data-slot') ?? '', element.localName]) {
    const slot = flat(name.replace(/^hamur-/, ''))
    const id = ids.find((one) => slot.startsWith(flat(one)))
    if (id) names.push(slot.slice(flat(id).length))
  }
  return names.concat(BY_ROLE[element.getAttribute('role') ?? ''] ?? [])
}

const BUTTON = 'button, summary, [role="button"], input[type="button"], input[type="submit"]'

export interface Answers {
  /** The rows the focused part answers, the nearest part's first. */
  rows: KeyRow[]
  /** The keys of those rows. */
  lit: Set<string>
}

/** The rows `focus` answers now. `ids` are the components on the stage, the page's first. */
export function answering(rows: KeyRow[], focus: Element, ids: string[]): Answers {
  const near = new Map<string, number>()
  let steps = 0
  const walk = (from: Element | null) => {
    for (let el = from; el && el !== document.body; el = el.parentElement) {
      for (const part of partsOf(el, ids)) if (!near.has(part)) near.set(part, steps)
      steps++
    }
  }
  const pointed = (attribute: string) => {
    const id = focus.getAttribute(attribute)
    return id ? document.getElementById(id) : null
  }
  walk(pointed('aria-activedescendant'))
  walk(focus)
  const expanded = focus.getAttribute('aria-expanded') === 'true'
  if (expanded)
    for (const part of partsOf(pointed('aria-controls') ?? focus, ids))
      if (!near.has(part)) near.set(part, steps)
  const open =
    expanded || !focus.closest('.cp-mount') || !!focus.closest('[role="dialog"], [data-open]')

  const parts = new Set(rows.map((row) => flat(row.part)))
  const whole = 1000
  const at = (row: KeyRow) => {
    const part = flat(row.part)
    const found = near.get(part)
    if (found !== undefined) return found
    // A Root that renders no element stands for the whole example.
    const table = part === 'root' && !!focus.closest('table')
    return !part || (part === 'root' && !table) ? whole : undefined
  }
  const answers = rows
    .map((row) => ({ row, near: at(row) }))
    .filter(({ row, near: distance }) => {
      if (distance === undefined) return false
      if (/^Opens (?!or)/.test(row.does) && expanded) return false
      return (
        open ||
        !row.chords.some((chord) => chord.includes('Escape')) ||
        !/^(Closes|Dismisses)/.test(row.does)
      )
    })
    .toSorted((a, b) => a.near! - b.near!)
    .map(({ row }) => row)
  const has = (key: string) =>
    answers.some((row) => row.chords.some((chord) => chord.join() === key))
  if (focus.matches(BUTTON) && !parts.has('')) {
    const missing = ['Enter', 'Space'].filter((key) => !has(key))
    if (missing.length)
      answers.push({
        chords: missing.map((key) => [key]),
        does: 'Presses the button in focus',
        part: '',
      })
  }
  return { rows: answers, lit: new Set(answers.flatMap((row) => row.chords.flat().map(keyName))) }
}

/** The row a press belongs to, with the modifiers held. */
export function rowOf(rows: KeyRow[], key: string, held: string[]) {
  const wanted = [...held, key].toSorted().join()
  const match = (chord: string[]) => chord.map(keyName).toSorted().join() === wanted
  return rows.find((row) => row.chords.some(match))
}

const FOCUSABLE =
  'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable="true"]'

const reachable = (root: ParentNode) =>
  [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) =>
      el.tabIndex >= 0 &&
      !el.matches(':disabled, [aria-disabled="true"]:not([role])') &&
      !el.closest('[inert]') &&
      el.checkVisibility({ visibilityProperty: true }),
  )

const FIELD =
  'input:not([type="checkbox"], [type="radio"], [type="button"], [type="range"]), textarea, [contenteditable="true"]'

/** Whether a key belongs to what has focus: a field, or anything that takes keys itself. */
export const takesKeys = (el: Element | null) =>
  !!el?.closest(`${FIELD}, select, [role]:not([role="group"], [role="region"], [role="main"])`)

const init = (key: string, held: string[]): KeyboardEventInit => ({
  key:
    key === 'Space' ? ' ' : key.length === 1 && !held.includes('Shift') ? key.toLowerCase() : key,
  code: /^[A-Z]$/.test(key) ? `Key${key}` : /^\d$/.test(key) ? `Digit${key}` : key,
  bubbles: true,
  cancelable: true,
  composed: true,
  shiftKey: held.includes('Shift'),
  ctrlKey: held.includes('Control'),
  metaKey: held.includes('Meta'),
  altKey: held.includes('Alt'),
})

/** What the browser does by itself for a key nobody took. */
function byDefault(
  target: HTMLElement,
  key: string,
  held: string[],
  inside: (el: Element) => boolean,
) {
  if (key === 'Tab') {
    const all = reachable(document)
    const next = all[all.indexOf(target) + (held.includes('Shift') ? -1 : 1)]
    if (next && inside(next)) next.focus()
    else target.blur()
  } else if (target.matches(FIELD)) {
    if (key === 'Backspace') document.execCommand('delete')
    else if (key === 'Delete') document.execCommand('forwardDelete')
    else if (key.length === 1 && !held.some((one) => one !== 'Shift'))
      document.execCommand('insertText', false, key.toLowerCase())
  } else if (target instanceof HTMLInputElement && target.type === 'range') {
    if (/^Arrow(Up|Right)$/.test(key)) target.stepUp()
    else if (/^Arrow(Down|Left)$/.test(key)) target.stepDown()
    else return
    target.dispatchEvent(new Event('input', { bubbles: true }))
    target.dispatchEvent(new Event('change', { bubbles: true }))
  } else if (key === 'Enter' && target.matches('button, a[href], summary')) target.click()
}

export interface KeysState {
  lit: Set<string>
  /** Whether the example has focus. */
  focused: boolean
  /** What the last key did. */
  said: string
}

export function watchKeys({
  stage,
  board,
  rows,
  ids,
  onChange,
}: {
  /** The element that holds the example (`.cp-mount` in it). */
  stage: HTMLElement
  /** The element that holds the drawn keys (`data-key`). */
  board: HTMLElement
  rows: KeyRow[]
  ids: string[]
  onChange: (state: KeysState) => void
}): () => void {
  const root = document.documentElement
  const caps = (key: string) =>
    board.querySelectorAll<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)
  const lower = (key: string, down: boolean) => {
    for (const cap of caps(key)) cap.toggleAttribute('data-down', down)
  }
  const raise = () => {
    for (const cap of board.querySelectorAll('[data-down]')) cap.removeAttribute('data-down')
  }
  // What an example opens is a child of <body>, outside every part of the site.
  const inside = (el: Element | null): el is HTMLElement =>
    !!el &&
    el !== document.body &&
    (stage.contains(el) || !el.closest('.ds, .ds-layer, .cp-toasts, .ui-surface'))
  const first = () => {
    const mount = stage.querySelector('.cp-mount')
    return mount ? reachable(mount)[0] : undefined
  }
  const focus = () => {
    const active = document.activeElement
    return inside(active) ? active : null
  }

  let said = ''
  let frame = 0
  let answers: Answers = { rows: [], lit: new Set() }
  const read = () => {
    frame = 0
    const active = focus()
    const from = active ?? first()
    answers = from ? answering(rows, from, ids) : { rows: [], lit: new Set() }
    if (!active) said = ''
    onChange({ lit: answers.lit, focused: !!active, said })
  }
  const refresh = () => {
    frame ||= requestAnimationFrame(read)
  }
  const say = (key: string, held: string[]) => {
    const row = rowOf(answers.rows, key, held)
    if (row) said = row.does
  }

  const latched = new Set<string>()
  const latch = (key: string, on: boolean) => {
    if (on) latched.add(key)
    else latched.delete(key)
    for (const cap of caps(key)) cap.setAttribute('aria-pressed', String(on))
  }
  const send = (key: string) => {
    if (MODIFIERS.includes(key)) return latch(key, !latched.has(key))
    root.dataset.keys = ''
    const start = focus()
    const target = start ?? first()
    if (!target) return
    if (!start) target.focus({ preventScroll: true })
    // The keys of the part just focused, not of the last frame's.
    answers = answering(rows, target, ids)
    const held = [...latched]
    say(key, held)
    if (target.dispatchEvent(new KeyboardEvent('keydown', init(key, held))))
      byDefault(target, key, held, inside)
    const up = document.activeElement instanceof HTMLElement ? document.activeElement : target
    const free = up.dispatchEvent(new KeyboardEvent('keyup', init(key, held)))
    if (
      key === 'Space' &&
      free &&
      up === target &&
      target.matches('button, summary, input[type="checkbox"], input[type="radio"]')
    )
      target.click()
    for (const one of held) latch(one, false)
    refresh()
  }

  const capOf = (e: Event) => {
    let at = e.target instanceof Element ? e.target : null
    // An open modal popup lays an empty element over the page: the press is for the cap under it.
    if (at && !at.hasChildNodes() && !at.closest('.ds') && e instanceof MouseEvent)
      at = document.elementsFromPoint(e.clientX, e.clientY).find((el) => board.contains(el)) ?? at
    return at && board.contains(at) ? at.closest<HTMLElement>('[data-key]') : null
  }
  let sent = false
  const onPointer = (e: Event) => {
    const cap = capOf(e)
    if (!cap) {
      if (e.type === 'pointerdown') delete root.dataset.keys
      return
    }
    // The press stays between the reader and the key: focus does not move to it, and an open popup
    // does not take it for a press outside.
    if (e.type !== 'touchstart') e.preventDefault()
    e.stopImmediatePropagation()
    const key = cap.dataset.key!
    if (e.type === 'pointerdown') {
      lower(key, true)
      // A finger may be about to scroll: its press counts once it lifts, as a click.
      sent = (e as PointerEvent).pointerType !== 'touch'
      if (sent) send(key)
    } else if (e.type === 'pointerup' || e.type === 'pointercancel') lower(key, false)
    else if (e.type === 'click') {
      // A screen reader's press is a click with no pointer before it.
      if (!sent) send(key)
      sent = false
    }
  }
  const onDown = (e: KeyboardEvent) => {
    if (!e.isTrusted) return
    const key = keyName(e.key)
    const active = document.activeElement
    const idle = !active || active === document.body || active.id === 'main'
    if (idle && key === 'Enter' && !e.defaultPrevented) {
      const target = first()
      if (!target) return
      e.preventDefault()
      root.dataset.keys = ''
      target.focus()
      lower(key, true)
      return
    }
    if (!focus()) return
    lower(key, true)
    const held = MODIFIERS.filter((one) => e.getModifierState(one) && one !== key)
    say(key, held)
    refresh()
  }
  const onUp = (e: KeyboardEvent) => {
    lower(keyName(e.key), false)
    refresh()
  }

  let listening: AbortController | null = null
  const listen = () => {
    if (listening) return
    listening = new AbortController()
    const { signal } = listening
    const capture = { capture: true, signal }
    for (const type of [
      'pointerdown',
      'pointerup',
      'pointercancel',
      'mousedown',
      'mouseup',
      'click',
    ])
      window.addEventListener(type, onPointer, capture)
    window.addEventListener('touchstart', onPointer, { ...capture, passive: true })
    window.addEventListener('keydown', onDown, capture)
    window.addEventListener('keyup', onUp, capture)
    window.addEventListener('blur', raise, { signal })
    for (const type of ['focusin', 'focusout', 'pointerup'])
      document.addEventListener(type, refresh, { signal })
    refresh()
  }
  const rest = () => {
    listening?.abort()
    listening = null
    raise()
    for (const key of [...latched]) latch(key, false)
  }
  const seen = new IntersectionObserver((entries) =>
    entries.at(-1)!.isIntersecting ? listen() : rest(),
  )
  seen.observe(board)
  // An example that arrives late (another framework's) changes which key is first to answer.
  const drawn = new MutationObserver(refresh)
  drawn.observe(stage, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['aria-expanded', 'role'],
  })
  return () => {
    seen.disconnect()
    drawn.disconnect()
    cancelAnimationFrame(frame)
    rest()
    delete root.dataset.keys
  }
}
