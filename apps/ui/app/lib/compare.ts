/**
 * Compare: five live examples of one component, one per framework, each with a controlled `open`.
 * The page sets the Root's `open`, hears its open-change event, puts its popup on the tile (the
 * Portal's `container`) and marks the Popup, through each library's play props (`setPlay` of
 * `../ui-examples/app/play.ts`). What the page reads is in `compare.server.ts`.
 */
import type { ApiFw, Fw } from './data'
import type { PartProps } from './examples'
import type { KeyRow } from './keys'

export interface CompareFw {
  id: Fw
  label: string
  /** The open-change event as the framework writes it: `onOpenChange`, `@open-change`, `(openChange)`. */
  event: string
  /** How the event reaches the page: `prop`, `emit` (Vue) or `output` (Angular). */
  via: string
  /** Its name on the part: `onOpenChange`, `openChange`. */
  channel: string
  /** The `open` prop's name in the framework. */
  open: string
  /** The example takes its Root's `open` from the page. */
  controlled: boolean
}
/** The example's file in a framework as shown: no play marks, the package scope as `@hamur`. */
export interface CompareCode {
  id: ApiFw
  label: string
  lang: string
  file: string
  code: string
}
/** An option or event of a part, as each framework writes it; null where it has none. */
export interface NameRow {
  part: string
  names: Record<ApiFw, string | null>
}
/** One measurement, written for each framework; null where there is none. */
export interface MeasuredRow {
  label: string
  values: Record<Fw, string | null>
}
export interface Pick {
  id: string
  label: string
  group: string
}
/** A component on the list, with its gzip size in each framework (its entry with core and dom). */
export interface CompareRow extends Pick {
  sizes: Record<Fw, number | null>
}
export interface CompareData {
  id: string
  label: string
  /** The example's name in the libraries. */
  example: string
  /** What stands in a frame until its example is there. */
  shape: string[]
  /** The Root has `modal`: Compare sets it to false, so the five can be open at once. */
  modal: boolean
  /** Enter on the example's first control opens it. */
  enter: boolean
  /** The popup opens beside its trigger. */
  beside: boolean
  /** The parts that take a `container` (the Portals). */
  containers: string[]
  /** The parts that lay the popup over the trigger, by the window's measures and not the frame's. */
  aligned: string[]
  /** The parts that render an element. */
  parts: string[]
  /** The keyboard rows, and the ids of the components they are of. */
  keys: KeyRow[]
  keysOf: string[]
  fws: CompareFw[]
  codes: CompareCode[]
  /** The components with a Compare page, by the pages' groups. */
  picks: Pick[]
  names: NameRow[]
  measured: MeasuredRow[]
  /** What the timings and the memory were measured on. */
  machine: { loads: number; chromium: string; name: string; date: string }
  /** The stylesheet of the component's examples, or null. */
  styles: string | null
}

/** The order of the five on Compare. */
export const ORDER: Fw[] = ['react', 'vue', 'svelte', 'angular', 'solid']

export const compareHref = (id: string, fw: string) => `/compare/${id}?framework=${fw}`

/* Events, in each framework's syntax. */

/**
 * What follows the event's name on a tile: a call for a callback prop,
 * `onOpenChange(true, { reason: 'trigger-press' })`; the value and the reason for an emitted
 * event or an output, `@open-change true · trigger-press`, `(openChange) true · trigger-press`.
 */
export function eventArgs(fw: CompareFw, open: boolean, reason: string) {
  return fw.via === 'emit' || fw.via === 'output'
    ? ` ${open} · ${reason}`
    : `(${open}, { reason: '${reason}' })`
}
/** The `open` prop set to a value, in the framework's template syntax. */
export function openAttr(fw: CompareFw, open: boolean) {
  if (fw.id === 'vue') return `:${fw.open}="${open}"`
  if (fw.id === 'angular') return `[${fw.open}]="${open}"`
  return `${fw.open}={${open}}`
}

/* The rendered popup. */

export interface PopupRead {
  role: string
  'aria-modal': string
  'aria-labelledby': string
  'data-open': string
}
export const POPUP_ATTRS = ['role', 'aria-modal', 'aria-labelledby', 'data-open'] as const

/** The attributes of a framework's popup, read from the page; null when it is not in the page. */
export function readPopup(fw: Fw): PopupRead | null {
  const el = document.querySelector<HTMLElement>(`[data-cmp-popup="${fw}"]`)
  if (!el) return null
  const ids = el.getAttribute('aria-labelledby')
  const label = ids
    ? ids
        .split(/\s+/)
        .map((i) => document.getElementById(i)?.textContent?.trim() ?? `#${i} missing`)
        .join(' ')
    : null
  return {
    role: el.getAttribute('role') ?? 'absent',
    'aria-modal': el.getAttribute('aria-modal') ?? 'absent',
    'aria-labelledby': label == null ? 'absent' : `→ “${label}”`,
    'data-open': el.hasAttribute('data-open') ? 'present' : 'absent',
  }
}

/* The tiles' play props. */

/**
 * What one library's example on its tile takes from the page: the Root's `open` (and `modal`
 * false), the page's listener on its open-change event, the Portals' container (the tile's popup
 * box), a mark on the Popup to read its attributes by and each part's name for the keys
 * (`lib/keys.ts`).
 */
export function tilePlay(
  info: CompareData,
  fw: CompareFw,
  open: boolean,
  container: HTMLElement | null,
  onOpenChange: (open: boolean, details: { reason: string; event?: Event }) => void,
): Record<string, PartProps> {
  const listener =
    fw.via === 'emit' ? `on${fw.channel[0].toUpperCase()}${fw.channel.slice(1)}` : fw.channel
  const change =
    fw.via === 'output'
      ? (e: { open: boolean; details: { reason: string; event?: Event } }) =>
          onOpenChange(e.open, e.details)
      : onOpenChange
  const parts: Record<string, PartProps> = Object.fromEntries(
    info.parts.map((part) => [part, { 'data-example-part': part }]),
  )
  const give = (part: string, props: PartProps) => {
    parts[part] = { ...parts[part], ...props }
  }
  give('Root', { [fw.open]: open, ...(info.modal ? { modal: false } : {}), [listener]: change })
  give('Popup', { 'data-cmp-popup': fw.id })
  for (const name of info.aligned) give(name, { alignItemWithTrigger: false })
  if (container) for (const name of info.containers) give(name, { container })
  return parts
}
