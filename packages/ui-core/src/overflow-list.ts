import type { ChangeEventDetails } from './events'
import type { StateAttributesMapping } from './props'
import { formatTagListLabel } from './tag-list'

export type OverflowListOrientation = 'horizontal' | 'vertical'
export type OverflowListCollapseFrom = 'start' | 'end'
export type OverflowListChangeReason = 'initial' | 'container-resize' | 'none'

export type OverflowListChangeEventDetails = ChangeEventDetails<OverflowListChangeReason>

export interface OverflowListHiddenItem {
  value: string | undefined
  /** The Item's place among all Items, in DOM order. */
  index: number
}

export interface OverflowListRootState {
  hiddenCount: number
  overflowing: boolean
  orientation: OverflowListOrientation
}

export interface OverflowListItemState {
  hidden: boolean
  pinned: boolean
}

export interface OverflowListIndicatorState {
  hiddenCount: number
  label: string
}

export interface OverflowListActions {
  measure(): void
}

export interface OverflowListLabels {
  indicator: string
}

export const DEFAULT_OVERFLOW_LIST_LABELS: OverflowListLabels = {
  indicator: 'More items',
}

/** A total within this many px of the available size fits (row 14). */
export const OVERFLOW_LIST_SIZE_TOLERANCE = 0.5

/** The measuring passes per animation frame (row 16). */
export const OVERFLOW_LIST_MAX_PASSES = 2

/** Row 32: the trigger's name, `{count}` replaced by the hidden count. */
export function formatOverflowListLabel(
  labels: Partial<OverflowListLabels> | undefined,
  count: number,
) {
  return formatTagListLabel(labels?.indicator ?? DEFAULT_OVERFLOW_LIST_LABELS.indicator, { count })
}

export interface OverflowListOrderItem {
  pinned: boolean
  priority: number
}

/**
 * Row 26: the unpinned Items in the order they hide, by `priority` ascending, then from the
 * `collapseFrom` side; `capped` is how many of them `maxVisibleItems` hides (pinned Items count
 * toward the cap and are never hidden by it).
 */
export function getOverflowListHideOrder(options: {
  items: readonly OverflowListOrderItem[]
  collapseFrom: OverflowListCollapseFrom
  maxVisibleItems?: number | undefined
}) {
  const { items, collapseFrom, maxVisibleItems } = options
  const order: number[] = []
  items.forEach((item, index) => {
    if (!item.pinned) {
      order.push(index)
    }
  })
  const priority = (index: number) => {
    const value = items[index].priority
    return Number.isFinite(value) ? value : 0
  }
  order.sort((a, b) => priority(a) - priority(b) || (collapseFrom === 'end' ? b - a : a - b))
  const cap =
    maxVisibleItems == null || Number.isNaN(maxVisibleItems)
      ? items.length
      : Math.max(0, Math.floor(maxVisibleItems))
  const capped = Math.min(order.length, Math.max(0, items.length - cap))
  return { order, capped }
}

export interface OverflowListLayoutItem extends OverflowListOrderItem {
  /** The Item's border box on the axis plus its margins on the axis. */
  size: number
}

export interface OverflowListLayout {
  hidden: boolean[]
  indicatorVisible: boolean
  /** Whether what stays (the pinned Items at least) and the Indicator fit (row 23). */
  fits: boolean
}

/**
 * Rows 12, 15, 23 and 27: which Items hide. Nothing hides when every Item fits without the
 * Indicator (and neither `alwaysVisible` nor the cap asks for it); otherwise the Indicator and
 * its gap are reserved and the Items hide in the hide order until the rest fits or only pinned
 * Items remain. `indicatorSize` is `null` without an Indicator.
 */
export function getOverflowListLayout(input: {
  available: number
  gap: number
  items: readonly OverflowListLayoutItem[]
  indicatorSize: number | null
  alwaysVisible: boolean
  collapseFrom: OverflowListCollapseFrom
  maxVisibleItems?: number | undefined
}): OverflowListLayout {
  const { available, gap, items, indicatorSize, alwaysVisible, collapseFrom, maxVisibleItems } =
    input
  const { order, capped } = getOverflowListHideOrder({ items, collapseFrom, maxVisibleItems })
  const hidden = items.map(() => false)
  for (let step = 0; step < capped; step += 1) {
    hidden[order[step]] = true
  }

  const fits = (withIndicator: boolean) => {
    let total = 0
    let count = 0
    items.forEach((item, index) => {
      if (!hidden[index]) {
        total += item.size
        count += 1
      }
    })
    if (withIndicator && indicatorSize != null) {
      total += indicatorSize
      count += 1
    }
    total += Math.max(0, count - 1) * gap
    return total <= available + OVERFLOW_LIST_SIZE_TOLERANCE
  }

  if (capped === 0 && !alwaysVisible && fits(false)) {
    return { hidden, indicatorVisible: false, fits: true }
  }

  let next = capped
  while (next < order.length && !fits(true)) {
    hidden[order[next]] = true
    next += 1
  }
  const indicatorVisible = next > 0 || alwaysVisible
  return { hidden, indicatorVisible, fits: fits(indicatorVisible) }
}

/**
 * Row 38: what a server and the client's first render show, from the cap alone, by render order
 * from the `collapseFrom` side; `priority` applies from the first measure after hydration, since
 * a streamed Item cannot know the priorities of the Items after it.
 */
export function getOverflowListServerLayout(options: {
  items: readonly OverflowListOrderItem[]
  collapseFrom: OverflowListCollapseFrom
  maxVisibleItems?: number | undefined
  alwaysVisible?: boolean | undefined
}) {
  return getOverflowListCapLayout({
    ...options,
    items: options.items.map((item) => ({ pinned: item.pinned, priority: 0 })),
  })
}

/** The cap alone in the hide order, priority included: a Root with no size after mount (row 17). */
export function getOverflowListCapLayout(options: {
  items: readonly OverflowListOrderItem[]
  collapseFrom: OverflowListCollapseFrom
  maxVisibleItems?: number | undefined
  alwaysVisible?: boolean | undefined
}) {
  const { order, capped } = getOverflowListHideOrder(options)
  const hidden = options.items.map(() => false)
  for (let step = 0; step < capped; step += 1) {
    hidden[order[step]] = true
  }
  return { hidden, indicatorVisible: capped > 0 || options.alwaysVisible === true }
}

function booleanAttribute(name: string) {
  return (value: boolean): Record<string, string> | null => (value ? { [name]: '' } : null)
}

export const overflowListRootStateAttributes: StateAttributesMapping<OverflowListRootState> = {
  hiddenCount: () => null,
  overflowing: booleanAttribute('data-overflowing'),
  orientation: (orientation) => ({ 'data-orientation': orientation }),
}

export const overflowListItemStateAttributes: StateAttributesMapping<OverflowListItemState> = {
  hidden: () => null,
  pinned: booleanAttribute('data-pinned'),
}

export const overflowListIndicatorStateAttributes: StateAttributesMapping<OverflowListIndicatorState> =
  {
    hiddenCount: (count) => ({ 'data-hidden-count': String(count) }),
    label: () => null,
  }

export const OVERFLOW_LIST_HIDDEN_OVERRIDDEN_WARNING =
  'An OverflowList.Item is hidden, but the app’s CSS sets its display, which overrides the hidden ' +
  'attribute, so it still takes space and the row overflows. Add :not([hidden]) to the rule that ' +
  'sets display.'

export const OVERFLOW_LIST_ROOT_SIZE_WARNING =
  'The size of OverflowList.Root changed when Items were hidden or shown: its size depends on its ' +
  'content, so the measurement can never settle. Give the Root a size from its container, such as ' +
  'a width or flex: 1 with min-width: 0.'

export const OVERFLOW_LIST_SQUEEZED_ITEM_WARNING =
  'An OverflowList.Item is narrower than its content: it shrinks instead of hiding, so it is cut ' +
  'off. Give the Items flex-shrink: 0.'

export const OVERFLOW_LIST_PINNED_FIT_WARNING =
  'The pinned Items and the Indicator do not fit in OverflowList.Root, so they overflow it. Pin ' +
  'fewer Items or give the Root more room.'

export const OVERFLOW_LIST_NOT_FLEX_WARNING =
  'OverflowList.Root is neither a flex nor a grid container, so the whitespace between its Items ' +
  'is not measured and the row can overflow. Give it display: flex, inline-flex, grid or ' +
  'inline-grid.'

export const OVERFLOW_LIST_NO_INDICATOR_WARNING =
  'Items are hidden while no OverflowList.Indicator is mounted, so nothing can reach them. Render ' +
  'an OverflowList.Indicator with a trigger that lists the hidden Items.'
