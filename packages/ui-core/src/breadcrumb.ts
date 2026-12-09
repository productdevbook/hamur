import type { Props } from './props'

/**
 * The pure decisions of Breadcrumb, a component upstream does not have: which levels a long trail
 * hides behind one ellipsis (by count, never one level, never the last), the entries a Collection
 * renders, the texts and the props of each part. Nothing here reads the DOM, so a server render
 * and the client render agree.
 */

// ---------------------------------------------------------------------------------------------
// Collapse
// ---------------------------------------------------------------------------------------------

/** The hidden levels: `start` inclusive, `end` exclusive, as `Array.prototype.slice`. */
export interface BreadcrumbCollapse {
  start: number
  end: number
}

export interface BreadcrumbCollapseOptions {
  /** Collapse only when the trail has more levels than this; no collapse when not given. */
  maxItems?: number | undefined
  /** Levels kept at the start; clamped at 0. */
  itemsBeforeCollapse?: number | undefined
  /** Levels kept at the end; clamped at 1, so the last level always shows. */
  itemsAfterCollapse?: number | undefined
}

function toCount(value: number, min: number) {
  return Number.isFinite(value) ? Math.max(min, Math.floor(value)) : min
}

/**
 * The range of levels the ellipsis stands for, or `null` when the trail shows whole: when
 * `maxItems` is not given, when `count <= maxItems`, or when fewer than two levels would hide.
 * `maxItems` is a threshold, not a total.
 */
export function getBreadcrumbCollapse(
  count: number,
  maxItems: number | undefined,
  itemsBeforeCollapse: number = 1,
  itemsAfterCollapse: number = 1,
): BreadcrumbCollapse | null {
  if (maxItems == null || Number.isNaN(maxItems)) {
    return null
  }
  const total = toCount(count, 0)
  if (total <= Math.max(1, maxItems)) {
    return null
  }
  const start = toCount(itemsBeforeCollapse, 0)
  const end = total - toCount(itemsAfterCollapse, 1)
  if (end - start < 2) {
    return null
  }
  return { start, end }
}

/**
 * The development warning for a `maxItems` that the kept levels already reach, so the trail never
 * shows fewer levels than `maxItems` when it collapses; `null` when the options are consistent.
 */
export function getBreadcrumbCollapseWarning(options: BreadcrumbCollapseOptions): string | null {
  const { maxItems, itemsBeforeCollapse = 1, itemsAfterCollapse = 1 } = options
  if (maxItems == null) {
    return null
  }
  const kept = toCount(itemsBeforeCollapse, 0) + toCount(itemsAfterCollapse, 1)
  if (kept < maxItems) {
    return null
  }
  return (
    `Breadcrumb: \`itemsBeforeCollapse\` + \`itemsAfterCollapse\` (${kept}) is not below ` +
    `\`maxItems\` (${maxItems}), so a collapsed trail still shows at least ${kept} levels. ` +
    'Lower the kept levels or raise `maxItems`.'
  )
}

export const BREADCRUMB_SEPARATOR_IN_ITEM_WARNING =
  'Breadcrumb: a `Breadcrumb.Separator` is rendered inside a `Breadcrumb.Item`, which puts an ' +
  '`li` inside an `li` and is invalid HTML. Render the Separator beside the Items in the List, ' +
  'or give it `render` with a `span` when it belongs inside the Item.'

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

/** The texts of Breadcrumb. `{count}` is replaced in `ellipsis`. */
export interface BreadcrumbLabels {
  /** The name of the navigation landmark when the application gives none. */
  root: string
  /** The name of the trigger around the ellipsis, from the hidden levels' count. */
  ellipsis: string
}

export const DEFAULT_BREADCRUMB_LABELS: BreadcrumbLabels = {
  root: 'Breadcrumb',
  ellipsis: 'Show hidden levels',
}

/** The labels with the application's overrides applied; an `undefined` override is ignored. */
export function getBreadcrumbLabels(
  labels: Partial<BreadcrumbLabels> | undefined,
): BreadcrumbLabels {
  const result = { ...DEFAULT_BREADCRUMB_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof BreadcrumbLabels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value
      }
    }
  }
  return result
}

/** The ellipsis label with `{count}` replaced by the number of hidden levels. */
export function getBreadcrumbEllipsisLabel(labels: BreadcrumbLabels, count: number) {
  return labels.ellipsis.replace(/\{count\}/g, String(count))
}

// ---------------------------------------------------------------------------------------------
// Entries
// ---------------------------------------------------------------------------------------------

/** A visible level; `first` and `last` by rendered position, the ellipsis counted. */
export interface BreadcrumbItemEntry<Item = unknown> {
  type: 'item'
  item: Item
  index: number
  key: string
  first: boolean
  last: boolean
}

/** The hidden levels, `items.slice(start, end)`, and the name for the trigger around them. */
export interface BreadcrumbEllipsisEntry<Item = unknown> {
  type: 'ellipsis'
  items: Item[]
  start: number
  end: number
  key: 'ellipsis'
  label: string
}

export type BreadcrumbEntry<Item = unknown> =
  | BreadcrumbItemEntry<Item>
  | BreadcrumbEllipsisEntry<Item>

/** The entries a Collection renders, in order: the visible levels and at most one ellipsis. */
export function getBreadcrumbEntries<Item>(
  items: readonly Item[],
  options: BreadcrumbCollapseOptions = {},
  labels: BreadcrumbLabels = DEFAULT_BREADCRUMB_LABELS,
): BreadcrumbEntry<Item>[] {
  const collapse = getBreadcrumbCollapse(
    items.length,
    options.maxItems,
    options.itemsBeforeCollapse,
    options.itemsAfterCollapse,
  )
  const entries: BreadcrumbEntry<Item>[] = []
  const pushItem = (index: number) => {
    entries.push({
      type: 'item',
      item: items[index],
      index,
      key: `item-${index}`,
      first: entries.length === 0,
      last: false,
    })
  }
  if (collapse == null) {
    items.forEach((_, index) => pushItem(index))
  } else {
    for (let index = 0; index < collapse.start; index += 1) {
      pushItem(index)
    }
    entries.push({
      type: 'ellipsis',
      items: items.slice(collapse.start, collapse.end),
      start: collapse.start,
      end: collapse.end,
      key: 'ellipsis',
      label: getBreadcrumbEllipsisLabel(labels, collapse.end - collapse.start),
    })
    for (let index = collapse.end; index < items.length; index += 1) {
      pushItem(index)
    }
  }
  const lastEntry = entries[entries.length - 1]
  if (lastEntry?.type === 'item') {
    lastEntry.last = true
  }
  return entries
}

// ---------------------------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------------------------

/** The Root: named by `labels.root` unless the application gives `aria-label` or `aria-labelledby`. */
export function getBreadcrumbRootProps(labels: BreadcrumbLabels, named: boolean): Props {
  return { 'aria-label': named ? undefined : labels.root }
}

/** A Link: the current page when `active`; an `aria-current` the application gives wins. */
export function getBreadcrumbLinkProps(active: boolean): Props {
  return active ? { 'aria-current': 'page', 'data-active': '' } : {}
}

/** The Page: the current page as text, with no role, no `aria-disabled` and no `tabindex`. */
export function getBreadcrumbPageProps(): Props {
  return { 'aria-current': 'page' }
}

/** A Separator: hidden from assistive technology. */
export function getBreadcrumbSeparatorProps(): Props {
  return { 'aria-hidden': true }
}

/** An Ellipsis: hidden from assistive technology; the name is on the trigger around it. */
export function getBreadcrumbEllipsisProps(): Props {
  return { 'aria-hidden': true }
}
