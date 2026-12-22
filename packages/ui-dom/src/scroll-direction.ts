import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'

export interface ScrollReading {
  /** The px scrolled from the top, also in a `column-reverse` container. */
  scrollTop: number
  /** `scrollHeight - clientHeight`. */
  maxScroll: number
}

/** Whether `scroller` is the page's: its `scroll` events fire on the document. */
export function isPageScroller(scroller: Element) {
  const doc = ownerDocument(scroller)
  return scroller === doc.scrollingElement || scroller === doc.documentElement
}

/** Where `scroller` is, as `reduceScrollDirection` and its callers measure a distance. */
export function readScroll(scroller: Element): ScrollReading {
  const maxScroll = scroller.scrollHeight - scroller.clientHeight
  // A column-reverse container starts at its end, with 0 there and negative values above.
  const isReversed =
    ownerWindow(scroller).getComputedStyle(scroller).flexDirection === 'column-reverse'
  return { scrollTop: isReversed ? maxScroll + scroller.scrollTop : scroller.scrollTop, maxScroll }
}

type ScrollWatcher = (event: Event) => void

const sources = new WeakMap<EventTarget, { watchers: Set<ScrollWatcher>; stop: () => void }>()

// Not batched: a browser fires `scroll` at most once a frame.
export function watchScroll(scroller: Element, fn: ScrollWatcher): () => void {
  const target: EventTarget = isPageScroller(scroller) ? ownerWindow(scroller) : scroller
  let source = sources.get(target)
  if (!source) {
    const watchers = new Set<ScrollWatcher>()
    const notify = (event: Event) => {
      for (const watcher of Array.from(watchers)) if (watchers.has(watcher)) watcher(event)
    }
    source = { watchers, stop: addEventListener(target, 'scroll', notify, { passive: true }) }
    sources.set(target, source)
  }
  const { watchers, stop } = source
  // Its own function, so one passed twice is called and stopped twice.
  const watcher: ScrollWatcher = (event) => fn(event)
  watchers.add(watcher)
  return () => {
    if (watchers.delete(watcher) && watchers.size === 0) {
      stop()
      sources.delete(target)
    }
  }
}
