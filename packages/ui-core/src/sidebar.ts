import { REASONS, createChangeEventDetails } from './events'
import type { ChangeEventDetails } from './events'
import { resolveSplitterSize } from './splitter'
import type { SplitterMetrics, SplitterSize } from './splitter'

/**
 * The pure decisions of Sidebar, a component upstream does not have: what the expanded, rail,
 * hidden and drawer states show, the width and its bounds, the resize handle's value and keys,
 * a drag, the stored state and its cookie, the navigation keys and the texts. Nothing here reads
 * the DOM, so a server render and the client render agree.
 */

export type SidebarSide = 'start' | 'end'
export type SidebarCollapsedTo = 'rail' | 'hidden'
export type SidebarStorage = 'cookie' | 'local'
export type SidebarLength = number | string

export type SidebarOpenChangeReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.closePress
  | typeof REASONS.keyboard
  | typeof REASONS.drag
  | typeof REASONS.imperativeAction

export type SidebarDrawerOpenChangeReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.closePress
  | typeof REASONS.escapeKey
  | typeof REASONS.outsidePress
  | typeof REASONS.focusOut
  | typeof REASONS.linkPress
  | typeof REASONS.swipe
  | typeof REASONS.keyboard
  | typeof REASONS.windowResize
  | typeof REASONS.imperativeAction

export type SidebarWidthChangeReason =
  | typeof REASONS.drag
  | typeof REASONS.keyboard
  | typeof REASONS.imperativeAction

export type SidebarSectionChangeReason = typeof REASONS.triggerPress | typeof REASONS.none

export type SidebarOpenChangeEventDetails = ChangeEventDetails<SidebarOpenChangeReason>
export type SidebarDrawerOpenChangeEventDetails = ChangeEventDetails<SidebarDrawerOpenChangeReason>
export type SidebarWidthChangeEventDetails = ChangeEventDetails<SidebarWidthChangeReason>
export type SidebarSectionChangeEventDetails = ChangeEventDetails<SidebarSectionChangeReason>

export function createSidebarChangeDetails<Reason extends string>(
  reason: Reason,
  event?: Event,
  trigger?: Element,
): ChangeEventDetails<Reason> {
  return createChangeEventDetails(reason, event, trigger)
}

/** The defaults of the Root's options. */
export const SIDEBAR_DEFAULTS = {
  open: true,
  collapsedTo: 'rail' as SidebarCollapsedTo,
  drawerQuery: '(max-width: 767px)' as string | null,
  side: 'start' as SidebarSide,
  width: 256,
  minWidth: 192 as SidebarLength,
  maxWidth: 480 as SidebarLength,
  collapseThreshold: null as number | null,
  step: 8,
  largeStep: 64,
  shortcut: 'Mod+B' as string | null,
  storage: 'cookie' as SidebarStorage,
  closeOnNavigate: true,
  navigationKeys: true,
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

export interface SidebarLabels {
  /** The name of the drawer's dialog when no Header heading names it. */
  sidebar: string
  /** The name of the Trigger when it is given no `aria-label`. */
  trigger: string
  /** The name of the Close button when it is given no `aria-label`. */
  close: string
  /** The resize handle's `aria-valuetext`, `{value}` replaced by the width in pixels. */
  width: string
  /** The resize handle's `aria-valuetext` while the sidebar is collapsed. */
  collapsed: string
}

export const DEFAULT_SIDEBAR_LABELS: SidebarLabels = {
  sidebar: 'Sidebar',
  trigger: 'Sidebar',
  close: 'Close sidebar',
  width: '{value} pixels',
  collapsed: 'Collapsed',
}

export function getSidebarLabels(labels: Partial<SidebarLabels> | undefined): SidebarLabels {
  const result = { ...DEFAULT_SIDEBAR_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof SidebarLabels)[]) {
      const value = labels[key]
      if (value !== undefined) result[key] = value
    }
  }
  return result
}

// ---------------------------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------------------------

export interface SidebarStateInput {
  /** Whether the wide sidebar is expanded. */
  open: boolean
  collapsedTo: SidebarCollapsedTo
  /** Whether the drawer mode is on (the drawer query matches, on the client). */
  drawer: boolean
  /** Whether the drawer is open. */
  drawerOpen: boolean
}

export interface SidebarVisualState {
  /** The open state of the mode in force: expanded wide, or the drawer open. */
  open: boolean
  /** What a closed wide sidebar shows, `undefined` while expanded or in drawer mode. */
  collapsed: SidebarCollapsedTo | undefined
  /** Whether the wide sidebar is a rail of icons. */
  rail: boolean
  /** Whether the panel is out of the page: hidden wide, or the drawer closed. */
  hidden: boolean
}

/** What the sidebar shows for its state. */
export function getSidebarVisualState(input: SidebarStateInput): SidebarVisualState {
  if (input.drawer) {
    return { open: input.drawerOpen, collapsed: undefined, rail: false, hidden: !input.drawerOpen }
  }
  const collapsed = input.open ? undefined : input.collapsedTo
  return {
    open: input.open,
    collapsed,
    rail: collapsed === 'rail',
    hidden: collapsed === 'hidden',
  }
}

// ---------------------------------------------------------------------------------------------
// Width
// ---------------------------------------------------------------------------------------------

/** The measurements a CSS length needs; `null` on the server. */
export type SidebarMetrics = Omit<SplitterMetrics, 'size'>

/**
 * A length in pixels: a number is pixels, a string is a CSS length `parseSplitterSize` accepts
 * (`px`, `rem`, `em`, `vw`, `vh`, and `%` of the viewport's width). `fallback` for a malformed
 * length, and for a relative one without metrics.
 */
export function resolveSidebarLength(
  length: SidebarLength | null | undefined,
  metrics: SidebarMetrics | null,
  fallback: number,
): number {
  if (typeof length === 'number') return Number.isFinite(length) ? length : fallback
  if (typeof length !== 'string') return fallback
  const trimmed = length.trim()
  if (/^-?\d*\.?\d+%$/.test(trimmed)) {
    return metrics ? (parseFloat(trimmed) / 100) * metrics.viewportWidth : fallback
  }
  if (/^-?\d*\.?\d+(px)?$/.test(trimmed)) return parseFloat(trimmed)
  if (!metrics) return fallback
  const resolved = resolveSplitterSize(trimmed as SplitterSize, { ...metrics, size: 100 })
  return resolved == null ? fallback : resolved
}

export interface SidebarWidthBounds {
  min: number
  max: number
}

/** The width's bounds: `maxWidth` capped by the viewport, never under `minWidth`. */
export function getSidebarWidthBounds(options: {
  minWidth: SidebarLength
  maxWidth: SidebarLength
  metrics: SidebarMetrics | null
}): SidebarWidthBounds {
  const { metrics } = options
  const min = Math.max(0, resolveSidebarLength(options.minWidth, metrics, 192))
  let max = resolveSidebarLength(options.maxWidth, metrics, 480)
  if (metrics && metrics.viewportWidth > 0) max = Math.min(max, metrics.viewportWidth)
  return { min, max: Math.max(min, max) }
}

/** A width inside its bounds, rounded to the pixel. */
export function clampSidebarWidth(width: number, bounds: SidebarWidthBounds) {
  const value = Number.isFinite(width) ? width : bounds.min
  return Math.round(Math.min(bounds.max, Math.max(bounds.min, value)))
}

/** The `--sidebar-width` the Root sets. */
export const getSidebarWidthStyle = (width: number) => `--sidebar-width: ${Math.round(width)}px;`

// ---------------------------------------------------------------------------------------------
// Resize handle
// ---------------------------------------------------------------------------------------------

export interface SidebarSeparatorValues {
  now: number
  min: number
  max: number
  text: string
}

/**
 * The resize handle's value (the Window Splitter pattern over one panel, in pixels): the width
 * while expanded, the collapsed width (`0` while hidden) while collapsed.
 */
export function getSidebarSeparatorValues(options: {
  open: boolean
  collapsedTo: SidebarCollapsedTo
  width: number
  bounds: SidebarWidthBounds
  /** The rail's measured width; `0` before it is measured. */
  railWidth: number
  labels: SidebarLabels
}): SidebarSeparatorValues {
  const { open, bounds, labels } = options
  if (open) {
    const now = clampSidebarWidth(options.width, bounds)
    return { now, min: bounds.min, max: bounds.max, text: formatSidebarWidth(labels, now) }
  }
  const now = options.collapsedTo === 'rail' ? Math.round(options.railWidth) : 0
  return { now, min: Math.min(now, bounds.min), max: bounds.max, text: labels.collapsed }
}

export function formatSidebarWidth(labels: SidebarLabels, width: number) {
  return labels.width.replace('{value}', String(Math.round(width)))
}

/** Whether the panel is on the left of the page: the start side in left-to-right. */
export const isSidebarOnLeft = (side: SidebarSide, rtl: boolean) => (side === 'start') !== rtl

export type SidebarResizeAction = { type: 'width'; width: number } | { type: 'toggle' } | null

/**
 * What a key on the resize handle does. Arrows move the edge in their physical direction by
 * `step` (`largeStep` with Shift), Page Up and Page Down widen and narrow by `largeStep`, Home
 * and End go to the bounds, Enter collapses and restores. A collapsed sidebar is restored by a
 * key that would widen it, and by Enter.
 */
export function getSidebarResizeKeyAction(options: {
  key: string
  shiftKey: boolean
  side: SidebarSide
  rtl: boolean
  open: boolean
  width: number
  bounds: SidebarWidthBounds
  step: number
  largeStep: number
}): SidebarResizeAction {
  const { key, open, bounds } = options
  const left = isSidebarOnLeft(options.side, options.rtl)
  let delta: number | null = null
  switch (key) {
    case 'ArrowLeft':
    case 'ArrowRight': {
      const amount = options.shiftKey ? options.largeStep : options.step
      delta = (key === 'ArrowRight') === left ? amount : -amount
      break
    }
    case 'PageUp':
      delta = options.largeStep
      break
    case 'PageDown':
      delta = -options.largeStep
      break
    case 'Home':
      return open ? { type: 'width', width: bounds.min } : null
    case 'End':
      return open ? { type: 'width', width: bounds.max } : { type: 'toggle' }
    case 'Enter':
      return { type: 'toggle' }
    default:
      return null
  }
  if (!open) return delta > 0 ? { type: 'toggle' } : null
  const width = clampSidebarWidth(options.width + delta, bounds)
  return width === clampSidebarWidth(options.width, bounds) ? null : { type: 'width', width }
}

/**
 * The width of a drag: the width at the press moved by the pointer's horizontal offset since,
 * toward the page widening it. `collapse` when the raw width is under `collapseThreshold`.
 */
export function getSidebarDragWidth(options: {
  startWidth: number
  deltaX: number
  side: SidebarSide
  rtl: boolean
  bounds: SidebarWidthBounds
  collapseThreshold: number | null
}): { width: number; collapse: boolean } {
  const grow = isSidebarOnLeft(options.side, options.rtl) ? 1 : -1
  const raw = options.startWidth + grow * options.deltaX
  const collapse = options.collapseThreshold != null && raw < options.collapseThreshold
  return { width: clampSidebarWidth(raw, options.bounds), collapse }
}

// ---------------------------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------------------------

/** The state a `storageKey` keeps across reloads. */
export interface SidebarStoredState {
  open: boolean
  collapsedTo: SidebarCollapsedTo
  width: number
}

/** The stored value: compact JSON. */
export function serializeSidebarStorage(state: SidebarStoredState) {
  return JSON.stringify({
    open: state.open,
    collapsedTo: state.collapsedTo,
    width: Math.round(state.width),
  })
}

/** A stored value read back: each well-formed field, `null` for a malformed value. */
export function parseSidebarStorage(
  raw: string | null | undefined,
): Partial<SidebarStoredState> | null {
  if (!raw) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null
  const value = parsed as Record<string, unknown>
  const result: Partial<SidebarStoredState> = {}
  if (typeof value.open === 'boolean') result.open = value.open
  if (value.collapsedTo === 'rail' || value.collapsedTo === 'hidden') {
    result.collapsedTo = value.collapsedTo
  }
  if (typeof value.width === 'number' && Number.isFinite(value.width) && value.width > 0) {
    result.width = value.width
  }
  return Object.keys(result).length > 0 ? result : null
}

/**
 * The stored state of the sidebar `key` in a request's `Cookie` header, for a server that passes
 * it as `defaultOpen`, `collapsedTo` and `defaultWidth`; `null` when absent or malformed.
 */
export function readSidebarStorage(
  cookieHeader: string | null | undefined,
  key: string,
): Partial<SidebarStoredState> | null {
  if (!cookieHeader) return null
  for (const entry of cookieHeader.split(';')) {
    const index = entry.indexOf('=')
    if (index < 0 || entry.slice(0, index).trim() !== key) continue
    try {
      return parseSidebarStorage(decodeURIComponent(entry.slice(index + 1).trim()))
    } catch {
      return null
    }
  }
  return null
}

/** The `document.cookie` assignment that stores the state: a year, the whole site, `SameSite=Lax`. */
export function getSidebarCookie(key: string, state: SidebarStoredState) {
  return `${key}=${encodeURIComponent(serializeSidebarStorage(state))}; path=/; max-age=31536000; SameSite=Lax`
}

// ---------------------------------------------------------------------------------------------
// Navigation keys
// ---------------------------------------------------------------------------------------------

/**
 * The index the Nav's optional keys move to among `count` visible items (the APG disclosure
 * navigation's keys, vertical): Down and Up the next and previous with no wrap, Home and End
 * the first and last; `null` for another key or no move.
 */
export function getSidebarNavIndex(key: string, index: number, count: number): number | null {
  if (count === 0) return null
  let next: number
  switch (key) {
    case 'ArrowDown':
      next = Math.min(count - 1, index + 1)
      break
    case 'ArrowUp':
      next = index < 0 ? 0 : Math.max(0, index - 1)
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = count - 1
      break
    default:
      return null
  }
  return next === index ? null : next
}

/** The first of the focus targets of 5.6 that exists: the cause, the first trigger, `finalFocus`. */
export function pickSidebarFocusTarget<T>(...candidates: (T | null | undefined)[]): T | null {
  for (const candidate of candidates) if (candidate != null) return candidate
  return null
}

/** The development warning of a drawer opened with no Close part. */
export const SIDEBAR_CLOSE_MISSING_WARNING =
  'Base UI: The Sidebar drawer opened without a <Sidebar.Close>. ' +
  'On a touch screen there is no Escape key, so a screen reader user cannot leave the drawer. ' +
  'Render a <Sidebar.Close> inside <Sidebar.Panel>.'

/** The development warning of an inline panel hidden with focus inside and nowhere to move it. */
export const SIDEBAR_FOCUS_LOST_WARNING =
  'Base UI: The Sidebar panel was hidden while it held focus, and no <Sidebar.Trigger> or ' +
  '`finalFocus` could take it, so focus went to the page body. ' +
  'Render a <Sidebar.Trigger> or pass `finalFocus`.'
