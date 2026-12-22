import { STICKY_CSS, STICKY_DEFAULTS } from './sticky'

export const HEADER_SCROLL_POLICIES = ['sticky', 'static', 'hide', 'compact'] as const

/** What a Row does while the page scrolls: stays, leaves with the page, hides on the way down, or gets smaller. */
export type HeaderScrollPolicy = (typeof HEADER_SCROLL_POLICIES)[number]

export const HEADER_DEFAULTS = {
  scrollPadding: STICKY_DEFAULTS.scrollPadding,
  scrollPolicy: 'sticky' as HeaderScrollPolicy,
}

export const HEADER_STATIC_HEIGHT = '--header-static-height'
export const HEADER_EXPANDED_HEIGHT = '--header-expanded-height'
export const HEADER_ROW_SHIFT = '--header-row-shift'

// A browser scrolls to a focused control where it is painted, before `focusin`: the Row is back by then.
// Not during a press, which would lose its click to a Row that moves.
export const HEADER_CSS = [
  STICKY_CSS,
  '[data-slot="header"]:focus-within:not(:active) [data-scroll-policy][data-shifted]{translate:none!important;transition:none!important}',
  `[data-slot="header"]:not(:active):has([data-scroll-policy="static"]:focus-within){${HEADER_STATIC_HEIGHT}:0px!important}`,
].join('')

const TOLERANCE = 0.5

/** How the Root is pinned; `null` when its CSS does not pin it, as in a short viewport. */
export type HeaderPosition = 'sticky' | 'fixed' | null

/** The policies that hold: only leading Rows of a sticky Root can leave with the page. */
export function getHeaderPolicies(
  policies: readonly HeaderScrollPolicy[],
  position: HeaderPosition,
): HeaderScrollPolicy[] {
  if (position === null) return policies.map(() => 'sticky')
  const first = policies.findIndex((policy) => policy !== 'static')
  const leading = position === 'fixed' ? 0 : first < 0 ? policies.length : first
  return policies.map((policy, index) =>
    policy === 'static' && index >= leading ? 'sticky' : policy,
  )
}

export interface HeaderRowSize {
  policy: HeaderScrollPolicy
  /** The px of the Row expanded. */
  height: number
  /** The px of the Row now. */
  current: number
}

export interface HeaderLayout {
  /** The px of the leading static Rows. */
  staticHeight: number
  /** The px of the other Rows, expanded: the travel before the `hide` Rows hide. */
  size: number
  /** The px the compact Rows are smaller by. */
  difference: number
  /** The px out of view while hidden. */
  hiddenHeight: number
  /** The px each Row moves up: the hidden heights of it and the earlier ones. */
  shifts: number[]
}

export function getHeaderLayout(rows: readonly HeaderRowSize[], hidden: boolean): HeaderLayout {
  const layout: HeaderLayout = {
    staticHeight: 0,
    size: 0,
    difference: 0,
    hiddenHeight: 0,
    shifts: [],
  }
  for (const { policy, height, current } of rows) {
    if (policy === 'static') layout.staticHeight += height
    else layout.size += height
    layout.difference += Math.max(0, height - current)
    if (hidden && policy === 'hide') layout.hiddenHeight += height
    layout.shifts.push(layout.hiddenHeight)
  }
  return layout
}

/**
 * Whether a `compact` Row is compact, `distance` px past where the Root pins. It expands only
 * there, so a height it changes cannot turn it back.
 */
export function isHeaderRowCompact(compact: boolean, distance: number, height: number) {
  return distance > (compact ? TOLERANCE : Math.max(TOLERANCE, height))
}

export const HEADER_MISPLACED_WARNING =
  'Header: the Root is inside an `article`, `aside`, `main`, `nav` or `section`, so it is not ' +
  'the banner of the page and landmark navigation does not find it. Render it outside them, first in ' +
  'the page.'

export const HEADER_BANNERS_WARNING =
  'Header: the page has a second banner, so landmark navigation cannot tell which one is the ' +
  "site's. Render one Header, and put a `header` of some content inside its `article`, `main` or " +
  '`section`.'

export const HEADER_STATIC_ORDER_WARNING =
  'Header: a Row with `scrollPolicy="static"` follows a Row that stays, so it cannot scroll away ' +
  'without moving that one, and it stays too. Put the static Rows first.'

export const HEADER_STATIC_FIXED_WARNING =
  'Header: a Row has `scrollPolicy="static"`, but the Root is `position: fixed`, which never ' +
  'scrolls, so the Row stays. Make the Root `position: sticky`.'

export const HEADER_ROW_ERROR =
  'Header: a Row is outside a Root, so nothing measures it and its `scrollPolicy` has no effect. ' +
  'Render <Header.Row> inside <Header.Root>.'

export interface HeaderFacts {
  policies: readonly HeaderScrollPolicy[]
  position: HeaderPosition
  misplaced: boolean
  /** The banners of the page. */
  banners: number
}

export function getHeaderWarnings({ policies, position, misplaced, banners }: HeaderFacts) {
  const warnings: string[] = []
  if (misplaced) warnings.push(HEADER_MISPLACED_WARNING)
  if (banners > 1) warnings.push(HEADER_BANNERS_WARNING)
  if (
    policies.some(
      (policy, index) => policy === 'static' && (policies[index - 1] ?? policy) !== policy,
    )
  ) {
    warnings.push(HEADER_STATIC_ORDER_WARNING)
  }
  if (position === 'fixed' && policies.includes('static')) {
    warnings.push(HEADER_STATIC_FIXED_WARNING)
  }
  return warnings
}
