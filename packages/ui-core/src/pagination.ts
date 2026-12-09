import { REASONS } from './events'

/**
 * The pure decisions of Pagination: which pages and ellipses show around the current page, the
 * bounds of First, Previous, Next and Last, the page count and item range helpers, the texts and
 * the page that keeps the first visible item after a page-size change. Pages are 1-based.
 * Nothing here reads the DOM, so a server render and the client render agree.
 */

/** A page of the range, keyed by its number so a pressed Item keeps its node across changes. */
export interface PaginationPageEntry {
  type: 'page'
  value: number
  key: string
}

/** The hidden pages before (`start`) or after (`end`) the current page's window. */
export interface PaginationEllipsisEntry {
  type: 'ellipsis'
  position: 'start' | 'end'
  key: string
}

export type PaginationEntry = PaginationPageEntry | PaginationEllipsisEntry

export interface PaginationRangeOptions {
  /** The current page; clamped into the range first. */
  page: number
  /** The number of pages, or `null` when the total is unknown. */
  totalPages: number | null
  /** Pages on each side of the current page. */
  siblingCount: number
  /** Pages always shown at each end. */
  boundaryCount: number
  /** Whether the range always has the same number of entries once the pages exceed it. */
  fixedItems: boolean
}

/** The number of entries of a fixed range: the ends, the window and an ellipsis on each side. */
export function getPaginationSlotCount(siblingCount: number, boundaryCount: number) {
  return 2 * boundaryCount + 2 * siblingCount + 3
}

/**
 * The entries of the range, in order. A hidden gap of one page shows that page, never an
 * ellipsis. With a known total, the first and last `boundaryCount` pages are always present and,
 * with `fixedItems`, the entry count is the slot count on every page once the pages exceed it. With
 * an unknown total, the range ends at the current page.
 */
export function getPaginationRange(options: PaginationRangeOptions): PaginationEntry[] {
  const siblingCount = toCount(options.siblingCount)
  const boundaryCount = toCount(options.boundaryCount)
  const total = options.totalPages == null ? null : toCount(options.totalPages)
  if (total === 0) {
    return []
  }
  const page = clampPaginationPage(options.page, total)

  let pages: number[]
  if (total == null) {
    pages = union(
      range(1, Math.min(boundaryCount, page)),
      range(Math.max(page - siblingCount, 1), page),
    )
    return withGaps(pages, page, page)
  }

  const slots = getPaginationSlotCount(siblingCount, boundaryCount)
  if (total <= slots) {
    return withGaps(range(1, total), page, total)
  }

  let low: number
  let high: number
  if (options.fixedItems) {
    low = Math.min(
      Math.max(page - siblingCount, boundaryCount + 2),
      total - boundaryCount - 2 * siblingCount - 1,
    )
    high = low + 2 * siblingCount
  } else {
    low = Math.max(page - siblingCount, 1)
    high = Math.min(page + siblingCount, total)
  }
  pages = union(
    range(1, boundaryCount),
    range(low, high),
    range(Math.max(total - boundaryCount + 1, 1), total),
  )
  return withGaps(pages, page, total)
}

/** Walks the shown pages, filling a gap of one page with it and a longer gap with an ellipsis. */
function withGaps(pages: number[], page: number, last: number): PaginationEntry[] {
  const entries: PaginationEntry[] = []
  let previous = 0
  const visit = (next: number) => {
    const gap = next - previous - 1
    if (gap === 1) {
      entries.push(pageEntry(previous + 1))
    } else if (gap > 1) {
      const position = next <= page ? 'start' : 'end'
      entries.push({ type: 'ellipsis', position, key: `ellipsis-${position}` })
    }
  }
  for (const value of pages) {
    visit(value)
    entries.push(pageEntry(value))
    previous = value
  }
  if (previous < last) {
    visit(last + 1)
  }
  return entries
}

function pageEntry(value: number): PaginationPageEntry {
  return { type: 'page', value, key: `page-${value}` }
}

function range(from: number, to: number) {
  const output: number[] = []
  for (let value = from; value <= to; value += 1) {
    output.push(value)
  }
  return output
}

function union(...lists: number[][]) {
  const output = [...new Set(lists.flat())]
  output.sort((a, b) => a - b)
  return output
}

function toCount(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
}

/**
 * The page to display: an integer from 1 to `totalPages` (1 when there are no pages), or at least
 * 1 when the total is unknown.
 */
export function clampPaginationPage(page: number, totalPages: number | null) {
  const value = Number.isFinite(page) ? Math.floor(page) : 1
  const max = totalPages == null ? Infinity : Math.max(totalPages, 1)
  return Math.min(Math.max(value, 1), max)
}

/** The number of pages that hold `itemCount` items, `pageSize` per page; at least 0. */
export function getPaginationPageCount(itemCount: number, pageSize: number) {
  return Math.ceil(toCount(itemCount) / normalizePageSize(pageSize))
}

/**
 * The 1-based, inclusive range of the items on a page: `{ start: 0, end: 0 }` when there are no
 * items. Without `itemCount` the last item of the page is `page * pageSize`.
 */
export function getPaginationItemRange(
  page: number,
  pageSize: number,
  itemCount?: number | null,
): { start: number; end: number } {
  const size = normalizePageSize(pageSize)
  if (itemCount == null) {
    const current = clampPaginationPage(page, null)
    return { start: (current - 1) * size + 1, end: current * size }
  }
  const count = toCount(itemCount)
  if (count === 0) {
    return { start: 0, end: 0 }
  }
  const current = clampPaginationPage(page, getPaginationPageCount(count, size))
  return { start: (current - 1) * size + 1, end: Math.min(current * size, count) }
}

/** The page whose first item is the first item of `page` before the page size changed. */
export function getPaginationPageAfterPageSizeChange(
  page: number,
  previousPageSize: number,
  nextPageSize: number,
) {
  const current = clampPaginationPage(page, null)
  return (
    Math.floor(
      ((current - 1) * normalizePageSize(previousPageSize)) / normalizePageSize(nextPageSize),
    ) + 1
  )
}

export const DEFAULT_PAGINATION_PAGE_SIZE_OPTIONS: readonly number[] = [10, 20, 50, 100]

/** The options of the page-size select, with the current size added in order when it is missing. */
export function getPaginationPageSizeOptions(
  options: readonly number[] | undefined,
  pageSize: number,
): number[] {
  const list = [...(options ?? DEFAULT_PAGINATION_PAGE_SIZE_OPTIONS)]
  if (!list.includes(pageSize)) {
    list.push(pageSize)
    list.sort((a, b) => a - b)
  }
  return list
}

function normalizePageSize(pageSize: number) {
  return Number.isFinite(pageSize) && pageSize >= 1 ? Math.floor(pageSize) : 1
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

/**
 * The texts of Pagination. `{page}`, `{totalPages}`, `{pageSize}`, `{start}`, `{end}` and
 * `{itemCount}` are replaced where they apply.
 */
export interface PaginationLabels {
  /** The name of the navigation landmark. */
  root: string
  /** The `aria-label` of an Item. */
  page: string
  /** The `aria-label` of Previous. */
  previous: string
  /** The `aria-label` of Next. */
  next: string
  /** The `aria-label` of First. */
  first: string
  /** The `aria-label` of Last. */
  last: string
  /** The text of Value. */
  value: string
  /** The text of Value while the total is unknown. */
  valueWithoutTotal: string
  /** The `aria-label` of PageSize. */
  pageSize: string
  /** The message of Status. */
  status: string
  /** The message of Status when `itemCount` is known. */
  statusRange: string
  /** The message of Status while the total is unknown. */
  statusWithoutTotal: string
}

export const DEFAULT_PAGINATION_LABELS: PaginationLabels = {
  root: 'Pagination',
  page: 'Page {page}',
  previous: 'Previous page',
  next: 'Next page',
  first: 'First page',
  last: 'Last page',
  value: 'Page {page} of {totalPages}',
  valueWithoutTotal: 'Page {page}',
  pageSize: 'Items per page',
  status: 'Page {page} of {totalPages}',
  statusRange: 'Showing {start}–{end} of {itemCount}',
  statusWithoutTotal: 'Page {page}',
}

/** The labels with the application's overrides applied; an `undefined` override is ignored. */
export function getPaginationLabels(
  labels: Partial<PaginationLabels> | undefined,
): PaginationLabels {
  const result = { ...DEFAULT_PAGINATION_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof PaginationLabels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value
      }
    }
  }
  return result
}

/** Replaces each `{name}` of the template; an unknown name stays as written. */
export function formatPaginationLabel(
  template: string,
  values: Record<string, number | string | null | undefined>,
) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = values[key]
    return value == null ? match : String(value)
  })
}

// ---------------------------------------------------------------------------------------------
// Model
// ---------------------------------------------------------------------------------------------

export interface PaginationInput {
  /** The page the application or the state holds, before clamping. */
  value: number
  /** The number of pages; wins over `itemCount`. */
  totalPages?: number | null | undefined
  /** The number of items; gives the page count with `pageSize` when `totalPages` is absent. */
  itemCount?: number | null | undefined
  pageSize: number
  siblingCount: number
  boundaryCount: number
  fixedItems: boolean
  /** Whether a next page exists while the total is unknown. */
  hasNextPage: boolean
  disabled: boolean
  labels?: Partial<PaginationLabels> | undefined
}

export interface PaginationModel {
  /** The displayed page, clamped. */
  page: number
  /** Whether the given page was outside the range and is displayed clamped. */
  outOfRange: boolean
  /** The number of pages, or `null` when it is unknown. */
  totalPages: number | null
  pageSize: number
  itemCount: number | null
  hasNextPage: boolean
  disabled: boolean
  labels: PaginationLabels
  entries: PaginationEntry[]
}

/** The number of pages: `totalPages`, else from `itemCount` and `pageSize`, else unknown. */
export function getPaginationTotalPages(input: {
  totalPages?: number | null | undefined
  itemCount?: number | null | undefined
  pageSize: number
}): number | null {
  if (input.totalPages != null) {
    return toCount(input.totalPages)
  }
  if (input.itemCount != null) {
    return getPaginationPageCount(input.itemCount, input.pageSize)
  }
  return null
}

export function getPaginationModel(input: PaginationInput): PaginationModel {
  const pageSize = normalizePageSize(input.pageSize)
  const totalPages = getPaginationTotalPages({
    totalPages: input.totalPages,
    itemCount: input.itemCount,
    pageSize,
  })
  const page = clampPaginationPage(input.value, totalPages)
  return {
    page,
    outOfRange: page !== input.value,
    totalPages,
    pageSize,
    itemCount: input.itemCount == null ? null : toCount(input.itemCount),
    hasNextPage: input.hasNextPage,
    disabled: input.disabled,
    labels: getPaginationLabels(input.labels),
    entries: getPaginationRange({
      page,
      totalPages,
      siblingCount: input.siblingCount,
      boundaryCount: input.boundaryCount,
      fixedItems: input.fixedItems,
    }),
  }
}

// ---------------------------------------------------------------------------------------------
// Controls
// ---------------------------------------------------------------------------------------------

export type PaginationControl = 'first' | 'previous' | 'next' | 'last'

export type PaginationChangeReason =
  | typeof REASONS.itemPress
  | typeof REASONS.previousPress
  | typeof REASONS.nextPress
  | typeof REASONS.firstPress
  | typeof REASONS.lastPress
  | typeof REASONS.pageSizeChange
  | typeof REASONS.none

export type PaginationPageSizeChangeReason = typeof REASONS.pageSizeChange

export const PAGINATION_CONTROL_REASONS = {
  first: REASONS.firstPress,
  previous: REASONS.previousPress,
  next: REASONS.nextPress,
  last: REASONS.lastPress,
} as const

/**
 * The page a control goes to and whether it is disabled: First and Previous on the first page,
 * Next and Last on the last one (all four with no pages), Next without `hasNextPage` and Last
 * always while the total is unknown, and every control of a disabled root.
 */
export function getPaginationControlState(
  control: PaginationControl,
  model: Pick<PaginationModel, 'page' | 'totalPages' | 'hasNextPage' | 'disabled'>,
): { page: number; disabled: boolean } {
  const { page, totalPages } = model
  let target: number
  let atBound: boolean
  if (control === 'first' || control === 'previous') {
    target = control === 'first' ? 1 : page - 1
    atBound = page <= 1 || totalPages === 0
  } else if (control === 'next') {
    target = page + 1
    atBound = totalPages == null ? !model.hasNextPage : page >= totalPages
  } else {
    target = totalPages ?? page
    atBound = totalPages == null || page >= totalPages
  }
  return { page: atBound ? page : target, disabled: model.disabled || atBound }
}

/** The texts of the model for Value, Status and an Item. */
export function getPaginationValues(model: PaginationModel) {
  const { start, end } = getPaginationItemRange(model.page, model.pageSize, model.itemCount)
  return {
    page: model.page,
    totalPages: model.totalPages,
    pageSize: model.pageSize,
    itemCount: model.itemCount,
    start,
    end,
  }
}

export function getPaginationItemLabel(model: PaginationModel, page: number) {
  return formatPaginationLabel(model.labels.page, { page, totalPages: model.totalPages })
}

export function getPaginationValueText(model: PaginationModel) {
  return formatPaginationLabel(
    model.totalPages == null ? model.labels.valueWithoutTotal : model.labels.value,
    getPaginationValues(model),
  )
}

export function getPaginationStatusMessage(model: PaginationModel) {
  const template =
    model.itemCount != null
      ? model.labels.statusRange
      : model.totalPages == null
        ? model.labels.statusWithoutTotal
        : model.labels.status
  return formatPaginationLabel(template, getPaginationValues(model))
}
