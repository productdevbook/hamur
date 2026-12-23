import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { mergeCleanups } from '@hamur/ui-utils/mergeCleanups'
import { getTarget } from '@hamur/ui-utils/shadowDom'
import { EDITABLE_SELECTOR } from './editable-target'
import { isPageScroller } from './scroll-direction'

/** Scrolling a range of text into view, through every scroll box around it. */

export interface ScrollRangeOptions {
  /** The space kept clear at the block edges of each scroll box, for sticky bars, in px. */
  insetBlock?: number | undefined
}

interface Box {
  top: number
  bottom: number
  left: number
  right: number
}

const parentOf = (element: Element): Element | null =>
  element.assignedSlot ??
  element.parentElement ??
  ((element.parentNode as ShadowRoot | null)?.host as Element | undefined) ??
  null

/** The elements around `node` the reader can scroll, the nearest first and the page last. */
export function getScrollers(node: Node): Element[] {
  const scrollers: Element[] = []
  let element = node.nodeType === 1 ? (node as Element) : node.parentElement
  const doc = ownerDocument(element)
  const page = doc.scrollingElement ?? doc.documentElement
  const win = ownerWindow(element)
  while (element && element !== page && element !== doc.documentElement) {
    const { overflowX, overflowY, position } = win.getComputedStyle(element)
    const scrolls =
      (/auto|scroll|overlay/.test(overflowY) && element.scrollHeight > element.clientHeight) ||
      (/auto|scroll|overlay/.test(overflowX) && element.scrollWidth > element.clientWidth)
    if (scrolls) scrollers.push(element)
    // The page does not move what is fixed to the window.
    if (position === 'fixed') return scrollers
    element = parentOf(element)
  }
  scrollers.push(page)
  return scrollers
}

function readBox(scroller: Element): Box {
  if (isPageScroller(scroller)) {
    const { clientHeight, clientWidth } = ownerDocument(scroller).documentElement
    return { top: 0, bottom: clientHeight, left: 0, right: clientWidth }
  }
  const rect = scroller.getBoundingClientRect()
  const top = rect.top + scroller.clientTop
  const left = rect.left + scroller.clientLeft
  return {
    top,
    bottom: top + scroller.clientHeight,
    left,
    right: left + scroller.clientWidth,
  }
}

/** The part of a scroller's box that is kept clear for the text. */
export function getScrollerView(scroller: Element, insetBlock = 0): Box {
  const box = readBox(scroller)
  const inset = Math.max(0, Math.min(insetBlock, (box.bottom - box.top) / 2 - 1))
  return { ...box, top: box.top + inset, bottom: box.bottom - inset }
}

const readRange = (range: Range): DOMRect | null => {
  // jsdom has no layout, and no rects of a range.
  if (typeof range.getBoundingClientRect !== 'function') return null
  return range.getBoundingClientRect()
}

const isInside = (start: number, end: number, from: number, to: number) =>
  // Text taller than the box is in view while it fills it.
  (start >= from - 0.5 && end <= to + 0.5) || (start <= from && end >= to)

/** Whether every scroll box around `range` shows it. */
export function isRangeInView(range: Range, { insetBlock = 0 }: ScrollRangeOptions = {}) {
  const rect = readRange(range)
  if (!rect) return true
  return getScrollers(range.startContainer).every((scroller) => {
    const view = getScrollerView(scroller, insetBlock)
    return (
      isInside(rect.top, rect.bottom, view.top, view.bottom) &&
      isInside(rect.left, rect.right, view.left, view.right)
    )
  })
}

/** How far to scroll: to the near edge when part of it is in view, else to the middle. */
function getDelta(start: number, end: number, from: number, to: number) {
  if (isInside(start, end, from, to)) return 0
  const size = end - start
  if (end <= from || start >= to) {
    return size > to - from ? start - from : (start + end) / 2 - (from + to) / 2
  }
  return start < from || size > to - from ? start - from : end - to
}

/**
 * Scrolls each scroll box around `range` as little as it takes to show it, and to its middle when
 * it was out of view. At once, whatever the `scroll-behavior`. Focus and selection stay.
 */
export function scrollRangeIntoView(range: Range, { insetBlock = 0 }: ScrollRangeOptions = {}) {
  for (const scroller of getScrollers(range.startContainer)) {
    const rect = readRange(range)
    if (!rect) return
    const view = getScrollerView(scroller, insetBlock)
    const top = getDelta(rect.top, rect.bottom, view.top, view.bottom)
    const left = getDelta(rect.left, rect.right, view.left, view.right)
    if (top !== 0 || left !== 0) {
      scroller.scrollTo({
        top: scroller.scrollTop + top,
        left: scroller.scrollLeft + left,
        behavior: 'instant',
      })
    }
  }
}

const isScrollKey = (event: KeyboardEvent) =>
  /^Page(Up|Down)$/.test(event.key) ||
  (/^(ArrowUp|ArrowDown|Home|End| )$/.test(event.key) &&
    !(getTarget(event) as Element | null)?.closest?.(EDITABLE_SELECTOR))

/**
 * Calls `fn` when the reader is about to scroll: the wheel, a finger, a press (a scrollbar's too) or
 * a key. A script's scroll, such as a virtualizer's, does not call it. Returns the stop.
 */
export function onReaderScroll(node: Node, fn: () => void) {
  const win = ownerWindow(node)
  const options = { capture: true, passive: true }
  return mergeCleanups(
    addEventListener(win, 'wheel', fn, options),
    addEventListener(win, 'touchmove', fn, options),
    addEventListener(win, 'pointerdown', fn, options),
    addEventListener(win, 'keydown', (event) => isScrollKey(event) && fn(), options),
  )
}
