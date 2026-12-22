import { ownerWindow } from '@hamur/ui-utils/owner'
import { scrollToInstantly } from './follow'

/** The reader's place: an element and its distance from the scroller's start edge. */
export interface ScrollAnchorRecord {
  readonly element: HTMLElement
  offset: number
  /** The scroll position it was recorded at, for `keepScrollAnchor`. */
  readonly position?: number | undefined
}

export interface ScrollAnchorSpace {
  /** The scroll box, `null` for the page. */
  scroller: HTMLElement | null
  vertical: boolean
  rtl?: boolean | undefined
}

const startOf = (element: Element, vertical: boolean) => {
  const rect = element.getBoundingClientRect()
  return vertical ? rect.top : rect.left
}

function readOffset(element: Element, { scroller, vertical }: ScrollAnchorSpace) {
  return startOf(element, vertical) - (scroller ? startOf(scroller, vertical) : 0)
}

/** Records the first of `elements`, in order, that is in view or past the start edge. */
export function recordScrollAnchor(
  elements: Iterable<HTMLElement>,
  space: ScrollAnchorSpace,
  edge: { top: number; left: number; right: number },
): ScrollAnchorRecord | null {
  for (const element of elements) {
    const rect = element.getBoundingClientRect()
    const visible = space.vertical
      ? rect.bottom > edge.top
      : space.rtl
        ? rect.left < edge.right
        : rect.right > edge.left
    if (visible) return { element, offset: readOffset(element, space) }
  }
  return null
}

/**
 * Records the places of the first elements in view, up to `limit`, so one of them is left when the
 * first is removed. `hint` is the index the last call returned: a scroll moves few elements, so the
 * search walks from there. Elements that are not rendered are passed over. Vertical only.
 */
export function recordScrollAnchors(
  elements: readonly HTMLElement[],
  scroller: HTMLElement,
  hint: number,
  limit: number,
): { index: number; records: ScrollAnchorRecord[] } {
  const box = scroller.getBoundingClientRect()
  const isPast = (element: HTMLElement) => {
    const rect = element.getBoundingClientRect()
    return rect.bottom <= box.top || (rect.height === 0 && element.getClientRects().length === 0)
  }
  let index = Math.min(Math.max(0, hint), Math.max(0, elements.length - 1))
  while (index < elements.length && isPast(elements[index])) index += 1
  for (let at = index - 1; at >= 0; at -= 1) {
    const rect = elements[at].getBoundingClientRect()
    if (rect.height === 0 && elements[at].getClientRects().length === 0) continue
    if (rect.bottom <= box.top) break
    index = at
  }
  const records: ScrollAnchorRecord[] = []
  for (let at = index; at < elements.length && records.length < limit; at += 1) {
    const rect = elements[at].getBoundingClientRect()
    if (rect.top >= box.bottom && records.length > 0) break
    if (!isPast(elements[at])) {
      records.push({
        element: elements[at],
        offset: rect.top - box.top,
        position: scroller.scrollTop,
      })
    }
  }
  return { index, records }
}

/** Takes the element's place now as the one to keep, after the reader's own scroll. */
export function refreshScrollAnchor(record: ScrollAnchorRecord, space: ScrollAnchorSpace) {
  if (record.element.isConnected) record.offset = readOffset(record.element, space)
}

/**
 * Scrolls by the distance the recorded element moved, so it is where the reader had it. The
 * distance is measured, so a browser that anchored the scroll itself is not corrected twice.
 */
export function correctScrollAnchor(record: ScrollAnchorRecord, space: ScrollAnchorSpace) {
  const { element } = record
  const { scroller, vertical } = space
  if (!element.isConnected) return
  const delta = readOffset(element, space) - record.offset
  if (Math.abs(delta) < 0.5) return
  const behavior = 'instant' as ScrollBehavior
  if (!scroller) {
    ownerWindow(element).scrollBy({ ...(vertical ? { top: delta } : { left: delta }), behavior })
  } else if (typeof scroller.scrollBy === 'function') {
    scroller.scrollBy({ ...(vertical ? { top: delta } : { left: delta }), behavior })
  } else if (vertical) {
    scroller.scrollTop += delta
  } else {
    scroller.scrollLeft += delta
  }
  record.offset = readOffset(element, space)
}

/** Whether the browser may anchor the scroller at `element`: nothing on the way opts out. */
function mayAnchor(element: Element, scroller: HTMLElement) {
  const win = ownerWindow(scroller)
  const allows = (node: Element) => {
    const value = win.getComputedStyle(node).getPropertyValue('overflow-anchor')
    return value !== '' && value !== 'none'
  }
  if (!allows(scroller)) return false
  for (let node: Element | null = element; node && node !== scroller; node = node.parentElement) {
    if (!allows(node)) return false
  }
  return true
}

/**
 * Scrolls by the distance the content before the recorded element grew, so a scroll of the reader's
 * that has no event yet stays. `anchored` says the browser could anchor while the change was laid
 * out: then a position that moved is taken as corrected already. Vertical only.
 */
export function keepScrollAnchor(
  record: ScrollAnchorRecord,
  scroller: HTMLElement,
  anchored: boolean,
): { grown: number; moved: number } {
  const position = scroller.scrollTop
  const from = record.position ?? position
  const max = scroller.scrollHeight - scroller.clientHeight
  const grown =
    readOffset(record.element, { scroller, vertical: true }) + position - record.offset - from
  // The browser clamps the position when the content shrinks: that is not the reader's.
  let moved = from > max && position >= max - 1 ? 0 : position - from
  if (Math.abs(grown) >= 0.5) {
    // Equal even while Log suspends anchoring: a layout read before the new Items bound was anchored.
    const corrected =
      (Math.abs(position - from - grown) < 1 ||
        (anchored && position >= 1 && Math.abs(moved) >= 1)) &&
      mayAnchor(record.element, scroller)
    if (corrected) moved = position - from - grown
    else scrollToInstantly(scroller, from + moved + grown)
  }
  return { grown, moved }
}
