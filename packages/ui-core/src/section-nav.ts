/**
 * The pure decisions of SectionNav: the defaults, the Indicator's variables, the edges the row
 * overflows, when the active link is scrolled into view and the development warnings. Nothing here
 * reads the DOM.
 */

import { getMaxScrollOffset, normalizeScrollOffset } from './scroll-edges'
import { getIndicatorRenderState } from './tabs'
import type { IndicatorRenderState, TabIndicatorGeometry } from './tabs'

export const SECTION_NAV_DEFAULTS = {
  navigationKeys: true,
  scrollActiveIntoView: true,
}

export const SECTION_NAV_INDICATOR_CSS_VARS = {
  left: '--active-link-left',
  right: '--active-link-right',
  top: '--active-link-top',
  bottom: '--active-link-bottom',
  width: '--active-link-width',
  height: '--active-link-height',
} as const

/** What the Indicator renders from the active Link's geometry (`null`: there is none to mark). */
export function getSectionNavIndicatorRenderState(
  geometry: TabIndicatorGeometry | null,
): IndicatorRenderState {
  return getIndicatorRenderState(geometry, SECTION_NAV_INDICATOR_CSS_VARS)
}

export interface SectionNavScrollMetrics {
  /** As the DOM gives it: `0` at the start and negative past it from right to left. */
  scrollLeft: number
  scrollWidth: number
  clientWidth: number
  rtl: boolean
}

export interface SectionNavEdges {
  readonly start: boolean
  readonly end: boolean
}

/** The logical sides on which links are scrolled out of the row. */
export function getSectionNavEdges(metrics: SectionNavScrollMetrics): SectionNavEdges {
  const max = getMaxScrollOffset(metrics.scrollWidth, metrics.clientWidth)
  const offset = normalizeScrollOffset(metrics.rtl ? -metrics.scrollLeft : metrics.scrollLeft, max)
  return { start: offset > 0, end: offset < max }
}

export interface SectionNavScrollInput {
  /** Whether another Link was shown as the active one before. */
  hadLink: boolean
  /** Whether the active Link is not the one shown before. */
  changed: boolean
  /** Whether the row's own width changed. */
  resized: boolean
  /** Whether the active Link was in view before what changed. */
  inView: boolean
}

/**
 * How the row scrolls to its active Link, `null` for not at all. A Link the reader scrolled away
 * from stays away when only a label or a counter changes its size.
 */
export function getSectionNavScrollBehavior(
  input: SectionNavScrollInput,
): 'auto' | 'instant' | null {
  if (input.changed) return input.hadLink ? 'auto' : 'instant'
  return input.resized || input.inView ? 'instant' : null
}

export const SECTION_NAV_ACTIVE_WARNING =
  'SectionNav: more than one Link is `active`, so more than one link is announced as the current ' +
  'page and the Indicator marks only the first. Pass `active` to the Link of the current section ' +
  'only.'

export const SECTION_NAV_ROOT_NAME_WARNING =
  'SectionNav: the Root has no accessible name, so screen readers list it as one more navigation ' +
  'landmark without saying whose sections it holds. Pass `aria-label` or `aria-labelledby` to ' +
  '<SectionNav.Root>.'

export const SECTION_NAV_HREF_WARNING =
  'SectionNav: a Link renders an `<a>` without `href`, which is a placeholder, not a link: it is ' +
  "not focusable and is not announced as a link. Pass `href`, or `render` your router's link."

export const SECTION_NAV_LINK_NAME_WARNING =
  'SectionNav: a Link has no accessible name, so screen readers announce it without saying where ' +
  'it goes. Give it text, or pass `aria-label` to an icon-only Link.'

export interface SectionNavFacts {
  /** The Links in view of assistive technology that are `active`. */
  active: number
  /** Whether the Root has a name. */
  named: boolean
}

/** The warnings for the Root and its active Links. */
export function getSectionNavWarnings(facts: SectionNavFacts): string[] {
  const warnings: string[] = []
  if (facts.active > 1) warnings.push(SECTION_NAV_ACTIVE_WARNING)
  if (!facts.named) warnings.push(SECTION_NAV_ROOT_NAME_WARNING)
  return warnings
}

export interface SectionNavLinkFacts {
  /** Whether the Link renders an `<a>`. */
  anchor: boolean
  href: boolean
  named: boolean
}

/** The warnings for a bound Link. */
export function getSectionNavLinkWarnings(link: SectionNavLinkFacts): string[] {
  const warnings: string[] = []
  if (link.anchor && !link.href) warnings.push(SECTION_NAV_HREF_WARNING)
  if (!link.named) warnings.push(SECTION_NAV_LINK_NAME_WARNING)
  return warnings
}
