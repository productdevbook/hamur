import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { Frame } from './popups/timeout'

export type OverflowMeasureReason = 'container-resize' | 'none'

export type OverflowRead = (reason: OverflowMeasureReason) => (() => void) | undefined

export interface OverflowObservation {
  measure(): void
  schedule(): void
  stop(): void
}

class OverflowMeasurer {
  private readonly reads = new Map<Element, OverflowRead>()
  private readonly scheduled = new Set<Element>()
  private readonly held = new Map<Element, () => void>()
  private readonly frame = new Frame()
  private readonly heldFrame = new Frame()
  private readonly resize: ResizeObserver | null
  private readonly mutations: MutationObserver | null
  private readonly fonts: EventTarget | undefined

  constructor(
    element: Element,
    private readonly ended: () => void,
  ) {
    const view = ownerWindow(element) as Window & typeof globalThis
    this.resize = view.ResizeObserver
      ? new view.ResizeObserver((entries) => this.onResize(entries))
      : null
    this.mutations = view.MutationObserver
      ? new view.MutationObserver((records) => this.onMutations(records))
      : null
    this.fonts = (ownerDocument(element) as { fonts?: EventTarget }).fonts
    this.fonts?.addEventListener?.('loadingdone', this.onFonts)
  }

  observe(element: Element, read: OverflowRead): OverflowObservation {
    this.reads.set(element, read)
    this.mutations?.observe(element, { childList: true, characterData: true, subtree: true })
    if (this.resize) this.resize.observe(element)
    else this.schedule(element)
    return {
      measure: () => this.run([element], 'none'),
      schedule: () => this.schedule(element),
      stop: () => {
        if (this.reads.get(element) === read) this.remove(element)
      },
    }
  }

  private remove(element: Element) {
    this.reads.delete(element)
    this.scheduled.delete(element)
    this.held.delete(element)
    this.resize?.unobserve(element)
    if (this.reads.size) return
    this.resize?.disconnect()
    this.mutations?.disconnect()
    this.fonts?.removeEventListener?.('loadingdone', this.onFonts)
    this.frame.cancel()
    this.heldFrame.cancel()
    this.ended()
  }

  private schedule(element: Element) {
    this.scheduled.add(element)
    this.frame.request(() => {
      const elements = Array.from(this.scheduled)
      this.scheduled.clear()
      this.run(elements, 'none')
    })
  }

  private read(elements: Iterable<Element>, reason: OverflowMeasureReason) {
    for (const element of elements) {
      const write = this.reads.get(element)?.(reason)
      if (write) this.held.set(element, write)
      else this.held.delete(element)
    }
  }

  private write() {
    // A write runs handlers that may stop another observation or measure again.
    for (const [element, write] of Array.from(this.held)) {
      if (this.held.get(element) !== write) continue
      this.held.delete(element)
      write()
    }
  }

  private run(elements: Iterable<Element>, reason: OverflowMeasureReason) {
    this.read(elements, reason)
    this.write()
  }

  // A write may mount a popup, and an element first observed inside the observer's loop is an error
  // the browser reports: the writes wait for the next frame.
  private onResize(entries: ResizeObserverEntry[]) {
    this.read(new Set(entries.map((entry) => entry.target)), 'container-resize')
    this.heldFrame.request(() => this.write())
  }

  private onMutations(records: MutationRecord[]) {
    const changed = new Set<Element>()
    for (const { target } of records) {
      let node: Node | null = target
      while (node && !this.reads.has(node as Element)) node = node.parentNode
      if (node) changed.add(node as Element)
    }
    this.run(changed, 'none')
  }

  private onFonts = () => this.run(Array.from(this.reads.keys()), 'none')
}

const measurers = new WeakMap<Document, OverflowMeasurer>()

export function observeOverflow(element: Element, read: OverflowRead): OverflowObservation {
  const doc = ownerDocument(element)
  let measurer = measurers.get(doc)
  if (!measurer) {
    const made = new OverflowMeasurer(element, () => {
      if (measurers.get(doc) === made) measurers.delete(doc)
    })
    measurer = made
    measurers.set(doc, made)
  }
  return measurer.observe(element, read)
}
