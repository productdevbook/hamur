import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'

/** How close to a scroll container's edge a drag scrolls it. */
export const AUTO_SCROLL_EDGE = 24

/**
 * Scrolls the nearest scroll container of `element` along `axis` while a drag is near its edge:
 * `block` is the vertical axis, `inline` the horizontal one. With `document`, a drag with no
 * scroll container scrolls the page against the viewport's edges.
 */
export function autoScrollOnDrag(
  element: HTMLElement,
  event: { clientX: number; clientY: number },
  axis: 'block' | 'inline',
  options?: { document?: boolean | undefined },
) {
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
  let start: number
  let end: number
  if (!container || container === doc.body) {
    const page = doc.scrollingElement as HTMLElement | null
    if (!options?.document || !page) {
      return
    }
    container = page
    start = 0
    end = inline ? win.innerWidth : win.innerHeight
  } else {
    const rect = container.getBoundingClientRect()
    start = inline ? rect.left : rect.top
    end = inline ? rect.right : rect.bottom
  }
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
