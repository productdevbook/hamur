import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'

/** How close to a scroll container's edge a drag scrolls it. */
export const AUTO_SCROLL_EDGE = 24

export interface DragScrollport {
  container: HTMLElement
  /** The edges in viewport coordinates: the top and the bottom, or the left and the right. */
  start: number
  end: number
}

/**
 * The nearest scroll container of `element` along `axis` and the edges it scrolls between; with
 * `document`, the page and the viewport's edges when there is none.
 */
export function getDragScrollport(
  element: HTMLElement,
  axis: 'block' | 'inline',
  options?: { document?: boolean | undefined },
): DragScrollport | null {
  const doc = ownerDocument(element)
  const win = ownerWindow(element)
  const inline = axis === 'inline'
  let container: HTMLElement | null = element.parentElement
  while (container && container !== doc.body) {
    const style = win.getComputedStyle(container)
    const overflow = inline ? style.overflowX : style.overflowY
    const scrollable = inline
      ? container.scrollWidth > container.clientWidth
      : container.scrollHeight > container.clientHeight
    if (/(auto|scroll)/.test(overflow) && scrollable) {
      break
    }
    container = container.parentElement
  }
  if (!container || container === doc.body) {
    const page = doc.scrollingElement as HTMLElement | null
    if (!options?.document || !page) {
      return null
    }
    return { container: page, start: 0, end: inline ? win.innerWidth : win.innerHeight }
  }
  const rect = container.getBoundingClientRect()
  return {
    container,
    start: inline ? rect.left : rect.top,
    end: inline ? rect.right : rect.bottom,
  }
}

/**
 * Scrolls the nearest scroll container of `element` along `axis` while a drag is near its edge:
 * `block` is the vertical axis, `inline` the horizontal one. With `document`, a drag with no
 * scroll container scrolls the page against the viewport's edges. `inset` is what covers the
 * edges, such as a sticky header, in CSS px.
 */
export function autoScrollOnDrag(
  element: HTMLElement,
  event: { clientX: number; clientY: number },
  axis: 'block' | 'inline',
  options?: {
    document?: boolean | undefined
    inset?: { start?: number | undefined; end?: number | undefined } | undefined
  },
) {
  const inline = axis === 'inline'
  const port = getDragScrollport(element, axis, options)
  if (!port) {
    return
  }
  const { container } = port
  const start = port.start + (options?.inset?.start ?? 0)
  const end = port.end - (options?.inset?.end ?? 0)
  const position = inline ? event.clientX : event.clientY
  const step = AUTO_SCROLL_EDGE / 2
  if (position < start + AUTO_SCROLL_EDGE) {
    if (inline) {
      container.scrollLeft -= step
    } else {
      container.scrollTop -= step
    }
  } else if (position > end - AUTO_SCROLL_EDGE) {
    if (inline) {
      container.scrollLeft += step
    } else {
      container.scrollTop += step
    }
  }
}
